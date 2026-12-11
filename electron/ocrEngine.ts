import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import { desktopCapturer, nativeImage, NativeImage, screen } from 'electron';

export interface OcrSubCapture {
  lines: string[];
  rawText: string;
  croppedPreviewDataUrl: string;
  ocrMs: number;
  cropBox?: { x: number; y: number; width: number; height: number };
}

export interface OcrCaptureResult {
  ok: boolean;
  captureId?: string;
  lines: string[];
  rawText: string;
  croppedPreviewDataUrl: string;
  fullPreviewDataUrl?: string;
  secondaryCapture?: OcrSubCapture;
  ocrMs: number;
  ocrLang: string;
  error?: string;
  cropBox?: { x: number; y: number; width: number; height: number };
  fullSize?: { width: number; height: number };
}

export interface CropRectNormalized {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

const WORKER_PS_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataWriter, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime]

# Fast C# LockBits preprocessor:
# Upscale 2x-3x with HighQualityBicubic + Max-RGB luminance contrast stretch + invert to crisp black ink on white paper.
# Max(R,G,B) keeps orange titles, amber tempers, blue affixes, gray roll ranges, and purple mythics equally sharp!
$csCode = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class D4TooltipPrep {
    public static byte[] PrepareForOcr(byte[] pngBytes) {
        using (var inMs = new System.IO.MemoryStream(pngBytes))
        using (var src = new Bitmap(inMs)) {
            int sw = src.Width;
            int sh = src.Height;

            // Sample luminance to detect dark-background game tooltips
            double sumLum = 0;
            int samples = 0;
            int stepX = Math.Max(1, sw / 24);
            int stepY = Math.Max(1, sh / 24);
            for (int y = 0; y < sh; y += stepY) {
                for (int x = 0; x < sw; x += stepX) {
                    Color c = src.GetPixel(x, y);
                    sumLum += (0.299 * c.R + 0.587 * c.G + 0.114 * c.B);
                    samples++;
                }
            }
            double avgLum = samples > 0 ? (sumLum / samples) : 40.0;
            bool isDark = avgLum < 135.0;

            // Scale so tooltip width is ~1150-1400px (sweet spot for Windows.Media.Ocr character height)
            double scale = 1.0;
            if (sw < 360) scale = 3.0;
            else if (sw < 520) scale = 2.5;
            else if (sw < 780) scale = 2.0;
            else if (sw < 1100) scale = 1.5;

            int scaledW = Math.Min(2200, (int)Math.Round(sw * scale));
            int scaledH = Math.Min(3000, (int)Math.Round(sh * scale));
            int pad = 24;
            int dstW = scaledW + pad * 2;
            int dstH = scaledH + pad * 2;

            using (var bmp = new Bitmap(dstW, dstH, PixelFormat.Format24bppRgb)) {
                using (var g = Graphics.FromImage(bmp)) {
                    g.Clear(isDark ? Color.Black : Color.White);
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = SmoothingMode.HighQuality;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.DrawImage(src, new Rectangle(pad, pad, scaledW, scaledH), new Rectangle(0, 0, sw, sh), GraphicsUnit.Pixel);
                }

                Rectangle rect = new Rectangle(0, 0, dstW, dstH);
                BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
                try {
                    int stride = data.Stride;
                    int totalBytes = Math.Abs(stride) * dstH;
                    byte[] buf = new byte[totalBytes];
                    Marshal.Copy(data.Scan0, buf, 0, totalBytes);

                    if (isDark) {
                        // Max-RGB luminance preserves red/orange/gold/blue/purple/dim-gray text identically on dark tooltip bg
                        const int floorVal = 40;
                        const double invSpan = 255.0 / (168.0 - 40.0);
                        for (int y = 0; y < dstH; y++) {
                            int rowOff = y * stride;
                            for (int x = 0; x < dstW; x++) {
                                int off = rowOff + x * 3;
                                int b = buf[off];
                                int g = buf[off + 1];
                                int r = buf[off + 2];
                                int maxCh = r > g ? (r > b ? r : b) : (g > b ? g : b);
                                // Blend max-channel with slight luminance so bright borders do not bleed into letters
                                int lum = (int)(maxCh * 0.82 + (0.299 * r + 0.587 * g + 0.114 * b) * 0.18);
                                int ink;
                                if (lum <= floorVal) {
                                    ink = 255; // clean white paper background
                                } else {
                                    double norm = (lum - floorVal) * invSpan;
                                    if (norm > 255.0) norm = 255.0;
                                    ink = 255 - (int)norm;
                                }
                                byte val = (byte)ink;
                                buf[off] = val;
                                buf[off + 1] = val;
                                buf[off + 2] = val;
                            }
                        }
                    } else {
                        for (int y = 0; y < dstH; y++) {
                            int rowOff = y * stride;
                            for (int x = 0; x < dstW; x++) {
                                int off = rowOff + x * 3;
                                int gray = (int)(0.299 * buf[off + 2] + 0.587 * buf[off + 1] + 0.114 * buf[off]);
                                int stretched = (int)((gray - 20) * 1.18);
                                if (stretched < 0) stretched = 0;
                                if (stretched > 255) stretched = 255;
                                byte val = (byte)stretched;
                                buf[off] = val;
                                buf[off + 1] = val;
                                buf[off + 2] = val;
                            }
                        }
                    }

                    Marshal.Copy(buf, 0, data.Scan0, totalBytes);
                } finally {
                    bmp.UnlockBits(data);
                }

                using (var outMs = new System.IO.MemoryStream()) {
                    bmp.Save(outMs, ImageFormat.Png);
                    return outMs.ToArray();
                }
            }
        }
    }
}
"@
Add-Type -TypeDefinition $csCode -ReferencedAssemblies System.Drawing

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]

function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

$availLangs = @()
try {
  foreach ($l in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) {
    $availLangs += [string]$l.LanguageTag
  }
} catch {}

$engines = @{}
function Get-OcrEngine([string]$preferredLang) {
  $key = if ($preferredLang) { $preferredLang } else { 'default' }
  if ($engines.ContainsKey($key)) { return $engines[$key] }
  $eng = $null
  if ($preferredLang) {
    foreach ($tag in $availLangs) {
      if ($tag.ToLower().StartsWith($preferredLang.ToLower().Substring(0, [Math]::Min(2, $preferredLang.Length)))) {
        try {
          $langObj = New-Object Windows.Globalization.Language($tag)
          $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($langObj)
          if ($eng) { break }
        } catch {}
      }
    }
  }
  if (-not $eng) {
    $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  }
  if (-not $eng -and $availLangs.Count -gt 0) {
    $langObj = New-Object Windows.Globalization.Language($availLangs[0])
    $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($langObj)
  }
  $engines[$key] = $eng
  return $eng
}

$defaultEng = Get-OcrEngine ''
$readyPayload = @{
  ready = $true
  available = ($null -ne $defaultEng)
  languages = $availLangs
  defaultLang = if ($defaultEng) { [string]$defaultEng.RecognizerLanguage.LanguageTag } else { '' }
} | ConvertTo-Json -Compress
[Console]::Out.WriteLine($readyPayload)
[Console]::Out.Flush()

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  try {
    $req = $line | ConvertFrom-Json
    if ($req.action -eq 'ping') {
      [Console]::Out.WriteLine('{"ok":true,"pong":true}')
      [Console]::Out.Flush()
      continue
    }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $eng = Get-OcrEngine ([string]$req.lang)
    if ($null -eq $eng) {
      $errObj = @{ id = $req.id; ok = $false; error = 'Windows OCR no disponible en este equipo' } | ConvertTo-Json -Compress
      [Console]::Out.WriteLine($errObj)
      [Console]::Out.Flush()
      continue
    }

    $rawBytes = [Convert]::FromBase64String([string]$req.imageBase64)
    $pngBytes = [D4TooltipPrep]::PrepareForOcr($rawBytes)

    $mem = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    $writer = New-Object Windows.Storage.Streams.DataWriter($mem.GetOutputStreamAt(0))
    $writer.WriteBytes($pngBytes)
    $null = Await ($writer.StoreAsync()) ([System.UInt32])
    $mem.Seek(0)
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($mem)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $res = Await ($eng.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $writer.Dispose()
    $mem.Dispose()

    $lines = @()
    foreach ($l in $res.Lines) {
      $txt = [string]$l.Text
      if ($txt.Trim()) { $lines += $txt.Trim() }
    }

    $outObj = @{
      id = $req.id
      ok = $true
      lines = $lines
      ocrMs = [int]$sw.ElapsedMilliseconds
      ocrLang = [string]$eng.RecognizerLanguage.LanguageTag
    } | ConvertTo-Json -Compress -Depth 4
    [Console]::Out.WriteLine($outObj)
    [Console]::Out.Flush()
  } catch {
    $errMsg = $_.Exception.Message
    if ($_.Exception.InnerException) { $errMsg = $_.Exception.InnerException.Message }
    $errObj = @{ id = if ($req) { $req.id } else { 0 }; ok = $false; error = [string]$errMsg } | ConvertTo-Json -Compress
    [Console]::Out.WriteLine($errObj)
    [Console]::Out.Flush()
  }
}
`;

interface PendingOcrJob {
  resolve: (res: { ok: boolean; lines?: string[]; ocrMs?: number; ocrLang?: string; error?: string }) => void;
  timer: NodeJS.Timeout;
}

/**
 * Lightweight persistent Windows Native OCR worker (zero external binaries/downloads).
 * Starts lazily on first use, processes images in ~150-250ms, and cleans up on app exit.
 */
export class WindowsOcrService {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private startPromise: Promise<void> | null = null;
  private buffer = '';
  private nextId = 1;
  private pending = new Map<number, PendingOcrJob>();

  // Keep ONLY the most recent lossless full-screen frame in memory so "Adjust crop" crops at 100% native resolution
  private lastCaptureId: string | null = null;
  private lastFullImage: NativeImage | null = null;
  private lastFullPreviewDataUrl: string | null = null;

  public available = false;
  public languages: string[] = [];
  public defaultLang = '';

  async ensureStarted(): Promise<void> {
    if (this.proc && !this.proc.killed) return;
    if (this.startPromise) return this.startPromise;

    this.startPromise = new Promise<void>((resolve) => {
      if (process.platform !== 'win32') {
        this.available = false;
        this.startPromise = null;
        resolve();
        return;
      }

      const encoded = Buffer.from(WORKER_PS_SCRIPT, 'utf16le').toString('base64');
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
      );
      this.proc = child;
      this.buffer = '';

      let settled = false;
      const finishInit = () => {
        if (!settled) {
          settled = true;
          this.startPromise = null;
          resolve();
        }
      };

      const initTimeout = setTimeout(() => {
        finishInit();
      }, 12_000);

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        this.buffer += chunk;
        let idx: number;
        while ((idx = this.buffer.indexOf('\n')) !== -1) {
          const line = this.buffer.slice(0, idx).trim();
          this.buffer = this.buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.ready) {
              this.available = Boolean(msg.available);
              this.languages = Array.isArray(msg.languages) ? msg.languages : [];
              this.defaultLang = typeof msg.defaultLang === 'string' ? msg.defaultLang : '';
              clearTimeout(initTimeout);
              finishInit();
              continue;
            }
            if (typeof msg.id === 'number') {
              const job = this.pending.get(msg.id);
              if (job) {
                clearTimeout(job.timer);
                this.pending.delete(msg.id);
                job.resolve(msg);
              }
            }
          } catch {
            // Ignore stray non-JSON stdout lines
          }
        }
      });

      child.on('exit', () => {
        clearTimeout(initTimeout);
        this.proc = null;
        this.startPromise = null;
        for (const [id, job] of this.pending.entries()) {
          clearTimeout(job.timer);
          job.resolve({ ok: false, error: 'Worker OCR detenido inesperadamente' });
          this.pending.delete(id);
        }
        finishInit();
      });

      child.on('error', () => {
        clearTimeout(initTimeout);
        this.proc = null;
        this.startPromise = null;
        finishInit();
      });
    });

    return this.startPromise;
  }

  dispose(): void {
    this.lastFullImage = null;
    this.lastFullPreviewDataUrl = null;
    this.lastCaptureId = null;
    if (this.proc && !this.proc.killed) {
      try {
        this.proc.kill();
      } catch {
        // Ignore cleanup error
      }
      this.proc = null;
    }
  }

  async recognizePngBuffer(
    pngBuf: Buffer,
    langHint: 'eses' | 'enus' = 'eses'
  ): Promise<{ ok: boolean; lines: string[]; ocrMs: number; ocrLang: string; error?: string }> {
    await this.ensureStarted();
    if (!this.proc || !this.available) {
      return {
        ok: false,
        lines: [],
        ocrMs: 0,
        ocrLang: '',
        error: 'Windows OCR nativo no disponible en este equipo.',
      };
    }

    const id = this.nextId++;
    const langTag = langHint === 'enus' ? 'en-US' : 'es-ES';
    const payload = JSON.stringify({
      id,
      action: 'ocr',
      lang: langTag,
      imageBase64: pngBuf.toString('base64'),
    });

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, lines: [], ocrMs: 0, ocrLang: '', error: 'Tiempo de espera OCR agotado' });
      }, 12_000);

      this.pending.set(id, {
        timer,
        resolve: (res) => {
          resolve({
            ok: Boolean(res.ok),
            lines: Array.isArray(res.lines) ? res.lines : [],
            ocrMs: typeof res.ocrMs === 'number' ? res.ocrMs : 0,
            ocrLang: typeof res.ocrLang === 'string' ? res.ocrLang : this.defaultLang,
            error: res.error,
          });
        },
      });

      try {
        this.proc!.stdin.write(payload + '\n', 'utf8');
      } catch (err: any) {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve({ ok: false, lines: [], ocrMs: 0, ocrLang: '', error: err?.message || 'Error enviando imagen al OCR' });
      }
    });
  }

  /**
   * Detect 1 or 2 side-by-side Diablo IV item tooltip boxes (single hover or Equipped vs Bag Compare Mode).
   * Uses screen HEIGHT (H) for tooltip width geometry since D4 UI scales by height (16:9, 21:9, 32:9).
   */
  private detectTooltipCropBoxes(
    img: NativeImage,
    cursorRelX?: number,
    cursorRelY?: number
  ): {
    primary: { x: number; y: number; width: number; height: number };
    secondary?: { x: number; y: number; width: number; height: number };
    secondaryCandidates: { x: number; y: number; width: number; height: number }[];
  } {
    const size = img.getSize();
    const W = size.width;
    const H = size.height;

    if (W <= 720 && H <= 1150) {
      return { primary: { x: 0, y: 0, width: W, height: H }, secondaryCandidates: [] };
    }

    const bmp = img.toBitmap(); // BGRA 4 bytes per pixel
    const stride = W * 4;

    const stepX = 4;
    const stepY = 5;
    const cols = Math.floor(W / stepX);
    const colDarkFrac = new Float32Array(cols);
    const colTopY = new Int32Array(cols);
    const colBotY = new Int32Array(cols);

    const scanYMin = Math.floor(H * 0.02);
    const scanYMax = Math.floor(H * 0.96);

    for (let cx = 0; cx < cols; cx++) {
      const x = cx * stepX;
      // Measure vertical dark-background density in a sliding window AND find tolerant vertical span
      // (Diablo IV tooltips have dark parchment interiors with 10-16px bright text lines inside)
      let runStart = -1;
      let runDarkCount = 0;
      let gapPx = 0;
      let bestDarkCount = 0;
      let bestStart = scanYMin;
      let bestEnd = scanYMin;
      const maxGapPx = Math.max(18, Math.round(H * 0.035)); // tolerate up to ~3.5% H bright text/icon rows inside tooltip

      for (let y = scanYMin; y < scanYMax; y += stepY) {
        const off = y * stride + x * 4;
        const b = bmp[off];
        const g = bmp[off + 1];
        const r = bmp[off + 2];
        const isDark = r < 54 && g < 50 && b < 56;
        if (isDark) {
          if (runStart < 0) {
            runStart = y;
            runDarkCount = 0;
          }
          runDarkCount++;
          gapPx = 0;
          if (runDarkCount > bestDarkCount) {
            bestDarkCount = runDarkCount;
            bestStart = runStart;
            bestEnd = y;
          }
        } else if (runStart >= 0) {
          gapPx += stepY;
          if (gapPx > maxGapPx) {
            runStart = -1;
            runDarkCount = 0;
            gapPx = 0;
          }
        }
      }

      const maxSteps = Math.max(1, (scanYMax - scanYMin) / stepY);
      colDarkFrac[cx] = bestDarkCount / maxSteps;
      colTopY[cx] = bestStart;
      colBotY[cx] = bestEnd;
    }

    // D4 tooltip width is consistently ~0.355*H to 0.405*H across 1080p, 1440p, 4K, and ultrawide
    const idealTooltipW = Math.round(H * 0.375);
    const minTooltipW = Math.round(H * 0.28);
    const maxTooltipW = Math.round(H * 0.47);

    // Helper: evaluate dark box bounds [sx, sx+sw] for vertical top/bot and dark coverage
    const measureWindow = (sx: number, sw: number) => {
      const c0 = Math.max(0, Math.floor(sx / stepX));
      const c1 = Math.min(cols - 1, Math.floor((sx + sw) / stepX));
      const tops: number[] = [];
      const bots: number[] = [];
      let darkCols = 0;
      for (let c = c0; c <= c1; c++) {
        if (colDarkFrac[c] >= 0.22) {
          darkCols++;
          tops.push(colTopY[c]);
          bots.push(colBotY[c]);
        }
      }
      const totalCols = Math.max(1, c1 - c0 + 1);
      const coverage = darkCols / totalCols;
      if (coverage < 0.65 || tops.length < 4) return null;
      tops.sort((a, b) => a - b);
      bots.sort((a, b) => a - b);
      const topRaw = tops[Math.floor(tops.length * 0.15)];
      const botRaw = bots[Math.floor(bots.length * 0.85)];
      const top = Math.max(0, topRaw - Math.round(H * 0.032));
      const bot = Math.min(H, botRaw + Math.round(H * 0.032));
      const h = bot - top;
      const topSpread = Math.abs(tops[Math.floor(tops.length * 0.8)] - tops[Math.floor(tops.length * 0.2)]);
      return { top, bot, h, coverage, topSpread };
    };

    // Helper: find vertical border seam (brightest/least-dark column) inside a narrow search band [xMin, xMax]
    const findVerticalSeam = (xMin: number, xMax: number): number => {
      const c0 = Math.max(0, Math.floor(xMin / stepX));
      const c1 = Math.min(cols - 1, Math.floor(xMax / stepX));
      let bestC = Math.round((c0 + c1) / 2);
      let bestScore = Infinity;
      for (let c = c0; c <= c1; c++) {
        // Prefer lower dark fraction (gap/border between two tooltips)
        const sc = colDarkFrac[c];
        if (sc < bestScore) {
          bestScore = sc;
          bestC = c;
        }
      }
      return bestC * stepX;
    };

    interface BoxCandidate {
      x: number;
      y: number;
      w: number;
      h: number;
      score: number;
    }
    const candidates: BoxCandidate[] = [];

    let spanStart = -1;
    for (let cx = 0; cx <= cols; cx++) {
      const ok = cx < cols && colDarkFrac[cx] >= 0.22;
      if (ok && spanStart < 0) {
        spanStart = cx;
      } else if (!ok && spanStart >= 0) {
        const spanPxStart = spanStart * stepX;
        const spanW = (cx - spanStart) * stepX;
        if (spanW >= minTooltipW) {
          const subBoxes: { sx: number; sw: number }[] = [];
          if (spanW <= maxTooltipW) {
            subBoxes.push({ sx: spanPxStart, sw: spanW });
          } else {
            // Wide dark area (e.g. Compare Mode 2 tooltips touching, or tooltips touching right Character/Inventory panel):
            // 1) Check exact tooltip-width steps from left edge (where EQUIPADO starts in Compare Mode)
            const countFromLeft = Math.min(3, Math.floor(spanW / (idealTooltipW * 0.88)));
            let curX = spanPxStart;
            for (let k = 0; k < countFromLeft; k++) {
              const approxRight = Math.min(spanPxStart + spanW, curX + idealTooltipW);
              const seam =
                k < countFromLeft - 1
                  ? findVerticalSeam(approxRight - Math.round(H * 0.03), approxRight + Math.round(H * 0.03))
                  : approxRight;
              const sw = Math.max(minTooltipW, Math.min(maxTooltipW, seam - curX));
              if (curX + sw <= spanPxStart + spanW + 8) {
                subBoxes.push({ sx: curX, sw });
              }
              curX = seam + 4;
            }
            // 2) Also sample cursor-adjacent tooltip boxes
            if (cursorRelX !== undefined) {
              const leftOfCursor = Math.max(
                spanPxStart,
                Math.min(spanPxStart + spanW - idealTooltipW, cursorRelX - idealTooltipW - Math.round(H * 0.02))
              );
              const rightOfCursor = Math.max(
                spanPxStart,
                Math.min(spanPxStart + spanW - idealTooltipW, cursorRelX + Math.round(H * 0.02))
              );
              subBoxes.push({ sx: leftOfCursor, sw: idealTooltipW });
              subBoxes.push({ sx: rightOfCursor, sw: idealTooltipW });
            }
          }

          for (const sb of subBoxes) {
            // Skip right-edge Character/Inventory panel and left-edge Stash/Vendor sidebar
            if (sb.sx + sb.sw > W * 0.94 && sb.sx > W * 0.68) continue;
            if (sb.sx < W * 0.06 && sb.sx + sb.sw < W * 0.32) continue;

            const m = measureWindow(sb.sx, sb.sw);
            if (!m || m.h < H * 0.22) continue;

            const flatnessBonus = m.topSpread < H * 0.06 ? 1.25 : 0.85;
            let distBonus = 1.0;
            if (cursorRelX !== undefined && cursorRelY !== undefined) {
              const cursorInside = cursorRelX >= sb.sx && cursorRelX <= sb.sx + sb.sw;
              const edgeDistX =
                cursorRelX < sb.sx
                  ? (sb.sx - cursorRelX) / H
                  : cursorRelX > sb.sx + sb.sw
                    ? (cursorRelX - (sb.sx + sb.sw)) / H
                    : 0;
              const dy = Math.abs(m.top + m.h / 2 - cursorRelY) / H;

              if (cursorInside) {
                distBonus = 0.72 - dy * 0.3;
              } else if (edgeDistX <= 0.24) {
                distBonus = 2.8 - edgeDistX * 3.5 - dy * 0.45;
              } else {
                distBonus = Math.max(0.08, 1.5 - edgeDistX * 2.2 - dy * 0.5);
              }
            }

            const widthMatch = 1 - Math.min(0.45, Math.abs(sb.sw - idealTooltipW) / idealTooltipW);
            const heightWeight = Math.min(0.78, m.h / H);
            candidates.push({
              x: Math.max(0, sb.sx - 6),
              y: m.top,
              w: Math.min(W - Math.max(0, sb.sx - 6), sb.sw + 12),
              h: Math.min(H - m.top, m.h),
              score: heightWeight * widthMatch * flatnessBonus * distBonus,
            });
          }
        }
        spanStart = -1;
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];

      // Snap a candidate box tightly to actual dark tooltip columns so outer background margins don't shift neighbor search
      const trimDarkBounds = (bx: number, bw: number) => {
        const c0 = Math.max(0, Math.floor(bx / stepX));
        const c1 = Math.min(cols - 1, Math.floor((bx + bw) / stepX));
        let leftC = c0;
        let rightC = c1;
        while (leftC < rightC && colDarkFrac[leftC] < 0.22) leftC++;
        while (rightC > leftC && colDarkFrac[rightC] < 0.22) rightC--;
        return { x: leftC * stepX, w: Math.max(stepX, (rightC - leftC + 1) * stepX) };
      };

      const trimmedPrim = trimDarkBounds(best.x, best.w);
      // If primary slightly bled past the seam into a left neighbor (wider than idealTooltipW), snap its left edge to the seam
      let primX = trimmedPrim.x;
      let primW = trimmedPrim.w;
      if (primW > idealTooltipW * 1.04) {
        const seam = findVerticalSeam(primX, primX + (primW - idealTooltipW) + Math.round(H * 0.03));
        if (seam > primX && primX + primW - seam >= minTooltipW) {
          primW = primX + primW - seam;
          primX = seam;
        }
      }
      const primM = measureWindow(primX, primW);
      const primary = {
        x: Math.max(0, primX - 4),
        y: primM ? primM.top : best.y,
        width: Math.min(W - Math.max(0, primX - 4), primW + 8),
        height: primM ? Math.min(H - primM.top, primM.h) : best.h,
      };

      // Search immediately to the LEFT and RIGHT of primary for a side-by-side Compare Mode companion tooltip.
      // Never allow negative offset / overlap into primary (prevents clipping Equipado's left edge and bleeding into Bag).
      const searchCompanion = (dir: 'left' | 'right') => {
        // 1) Find the exact vertical seam/gap adjacent to primary
        const seamBand = Math.round(H * 0.04);
        let innerEdge: number;
        if (dir === 'left') {
          const seam = findVerticalSeam(Math.max(0, primary.x - seamBand), primary.x + 2);
          // Walk left from seam until we hit the dark interior of the left companion tooltip
          let c = Math.min(cols - 1, Math.floor(seam / stepX));
          const minSearchC = Math.max(0, Math.floor((primary.x - H * 0.08) / stepX));
          while (c > minSearchC && colDarkFrac[c] < 0.22) c--;
          if (colDarkFrac[c] < 0.22) return null;
          innerEdge = Math.min(primary.x - 1, (c + 1) * stepX);

          // 2) Walk LEFT across contiguous dark tooltip columns to find the exact outer left border of Equipado
          let leftC = c;
          const minOuterC = Math.max(0, Math.floor((innerEdge - maxTooltipW) / stepX));
          let brightRun = 0;
          const maxBrightRunCols = Math.max(2, Math.round((H * 0.012) / stepX));
          let lastDarkC = c;
          while (leftC > minOuterC) {
            leftC--;
            if (colDarkFrac[leftC] >= 0.22) {
              lastDarkC = leftC;
              brightRun = 0;
            } else {
              brightRun++;
              if (brightRun >= maxBrightRunCols) break;
            }
          }
          let compLeft = lastDarkC * stepX;
          let compW = innerEdge - compLeft;
          // If dark dungeon background touches Equipado's left edge, clamp safely to 0.40*H (never narrower than real tooltip ~0.39*H!)
          if (compW > Math.round(H * 0.43)) {
            compLeft = Math.max(0, innerEdge - Math.round(H * 0.405));
            compW = innerEdge - compLeft;
          }
          // Never pick the left-side Stash/Vendor sidebar hugging the far left screen edge
          if (compLeft < W * 0.06 && innerEdge < W * 0.34) return null;
          if (compW < minTooltipW * 0.85) return null;
          const m = measureWindow(compLeft, compW);
          if (!m || m.h < H * 0.26 || m.coverage < 0.65) return null;
          if (Math.abs(m.top - primary.y) > H * 0.20) return null;

          // Safe outer left padding (+6px) while keeping right edge STRICTLY <= primary.x (zero bleed!)
          const paddedLeft = Math.max(0, compLeft - 6);
          const paddedRight = Math.min(primary.x, innerEdge + 2);
          return {
            x: paddedLeft,
            y: m.top,
            width: Math.max(10, paddedRight - paddedLeft),
            height: Math.min(H - m.top, m.h),
          };
        } else {
          const primRight = primary.x + primary.width;
          const seam = findVerticalSeam(Math.max(0, primRight - 2), Math.min(W - 1, primRight + seamBand));
          // Walk right from seam until we hit the dark interior of the right companion tooltip
          let c = Math.max(0, Math.floor(seam / stepX));
          const maxSearchC = Math.min(cols - 1, Math.floor((primRight + H * 0.08) / stepX));
          while (c < maxSearchC && colDarkFrac[c] < 0.22) c++;
          if (colDarkFrac[c] < 0.22) return null;
          innerEdge = Math.max(primRight + 1, c * stepX);

          // 2) Walk RIGHT across contiguous dark tooltip columns to find the exact outer right border
          let rightC = c;
          const maxOuterC = Math.min(cols - 1, Math.floor((innerEdge + maxTooltipW) / stepX));
          let brightRun = 0;
          const maxBrightRunCols = Math.max(2, Math.round((H * 0.012) / stepX));
          let lastDarkC = c;
          while (rightC < maxOuterC) {
            rightC++;
            if (colDarkFrac[rightC] >= 0.22) {
              lastDarkC = rightC;
              brightRun = 0;
            } else {
              brightRun++;
              if (brightRun >= maxBrightRunCols) break;
            }
          }
          let compRight = (lastDarkC + 1) * stepX;
          let compW = compRight - innerEdge;
          if (compW > Math.round(H * 0.43)) {
            compRight = Math.min(W, innerEdge + Math.round(H * 0.405));
            compW = compRight - innerEdge;
          }
          // Never pick the right-side Character/Inventory sidebar hugging the far right screen edge
          if (compRight > W * 0.92 && innerEdge > W * 0.65) return null;
          if (compW < minTooltipW * 0.85) return null;
          const m = measureWindow(innerEdge, compW);
          if (!m || m.h < H * 0.26 || m.coverage < 0.65) return null;
          if (Math.abs(m.top - primary.y) > H * 0.20) return null;

          // Keep left edge STRICTLY >= primRight (zero bleed!) and safe outer right padding (+6px)
          const paddedLeft = Math.max(primRight, innerEdge - 2);
          const paddedRight = Math.min(W, compRight + 6);
          return {
            x: paddedLeft,
            y: m.top,
            width: Math.max(10, paddedRight - paddedLeft),
            height: Math.min(H - m.top, m.h),
          };
        }
      };

      const leftNeighbor = searchCompanion('left');
      const rightNeighbor = searchCompanion('right');
      // Prioritize the side OPPOSITE the cursor:
      // - Hovering Stash/Vendor on the left -> cursor is LEFT of primary -> EQUIPADO is on the RIGHT!
      // - Hovering Inventory/Bag on the right -> cursor is RIGHT of primary -> EQUIPADO is on the LEFT!
      const cursorIsLeftOfPrimary =
        cursorRelX !== undefined && cursorRelX < primary.x + primary.width * 0.45;
      const secondaryCandidates = (
        cursorIsLeftOfPrimary ? [rightNeighbor, leftNeighbor] : [leftNeighbor, rightNeighbor]
      ).filter((b): b is { x: number; y: number; width: number; height: number } => Boolean(b));
      const secondary = secondaryCandidates[0] || undefined;
      return { primary, secondary, secondaryCandidates };
    }

    // Fallback: crop a tooltip-sized band immediately next to the cursor
    const fallbackW = Math.min(W, Math.round(H * 0.42));
    const fallbackH = Math.round(H * 0.80);
    let fx = Math.round((W - fallbackW) / 2);
    const fy = Math.round(H * 0.08);
    if (cursorRelX !== undefined) {
      if (cursorRelX > W * 0.48) {
        fx = Math.max(0, Math.round(cursorRelX - fallbackW - 12));
      } else {
        fx = Math.min(W - fallbackW, Math.max(0, Math.round(cursorRelX + 12)));
      }
    }
    return { primary: { x: fx, y: fy, width: fallbackW, height: fallbackH }, secondaryCandidates: [] };
  }

  private looksLikeD4TooltipText(lines: string[]): boolean {
    const joined = lines.join(' ').toLowerCase();
    const hasCoreTooltipMarker =
      /(?:poder\s*de\s*objeto|item\s*power|equipado|equipped|legendari|legendary|unic[oa]|unique|mitic[oa]|mythic|templados|tempers|requiere\s*nivel|requires?\s*level)/i.test(
        joined
      );
    if (hasCoreTooltipMarker) return true;
    // Reject Stash/Character panels that lack core tooltip headers
    if (/(?:\balijo\b|\barcon\b|\bstash\b|\bfiltros\b|estadisticas\s*y\s*materiales|stats\s*&\s*materials)/i.test(joined)) {
      return false;
    }
    return /(?:armadura|armor|\bdps\b)/i.test(joined);
  }

  /**
   * Capture a single on-demand frame from the game display using Electron desktopCapturer,
   * auto-crop the item tooltip, and run local Windows OCR.
   */
  async captureScreenAndAnalyze(
    langHint: 'eses' | 'enus' = 'eses',
    options?: { avoidDisplayId?: number }
  ): Promise<OcrCaptureResult> {
    try {
      const cursor = screen.getCursorScreenPoint();
      const allDisplays = screen.getAllDisplays();
      let targetDisplay = screen.getDisplayNearestPoint(cursor);
      let cursorOnTarget = true;

      // When triggered from the in-app button on a multi-monitor setup, capture the OTHER display (where the game is)
      // instead of screenshotting Sanctuary Codex itself!
      if (
        options?.avoidDisplayId !== undefined &&
        targetDisplay.id === options.avoidDisplayId &&
        allDisplays.length > 1
      ) {
        const other = allDisplays.find((d) => d.id !== options.avoidDisplayId);
        if (other) {
          targetDisplay = other;
          cursorOnTarget = false;
        }
      }

      const scaleFactor = targetDisplay.scaleFactor || 1;
      const physW = Math.max(1280, Math.round(targetDisplay.size.width * scaleFactor));
      const physH = Math.max(720, Math.round(targetDisplay.size.height * scaleFactor));

      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: physW, height: physH },
      });

      if (!sources || sources.length === 0) {
        return {
          ok: false,
          lines: [],
          rawText: '',
          croppedPreviewDataUrl: '',
          ocrMs: 0,
          ocrLang: '',
          error: 'No se pudo capturar la pantalla.',
        };
      }

      const matched =
        sources.find((s) => s.display_id === String(targetDisplay.id)) ||
        sources[0];

      const fullImg = matched.thumbnail;
      const fullSize = fullImg.getSize();
      if (fullSize.width < 10 || fullSize.height < 10) {
        return {
          ok: false,
          lines: [],
          rawText: '',
          croppedPreviewDataUrl: '',
          ocrMs: 0,
          ocrLang: '',
          error: 'La captura de pantalla salió vacía.',
        };
      }

      const cursorRelX = cursorOnTarget
        ? Math.round(
            ((cursor.x - targetDisplay.bounds.x) / Math.max(1, targetDisplay.bounds.width)) * fullSize.width
          )
        : undefined;
      const cursorRelY = cursorOnTarget
        ? Math.round(
            ((cursor.y - targetDisplay.bounds.y) / Math.max(1, targetDisplay.bounds.height)) * fullSize.height
          )
        : undefined;

      const { primary: cropBox, secondaryCandidates } = this.detectTooltipCropBoxes(
        fullImg,
        cursorRelX,
        cursorRelY
      );
      const croppedImg = fullImg.crop(cropBox);
      const cropPng = croppedImg.toPNG();
      const ocr = await this.recognizePngBuffer(cropPng, langHint);

      let secondaryCapture: OcrSubCapture | undefined;
      let matchedSecondaryBox: { x: number; y: number; width: number; height: number } | undefined;
      for (const candBox of secondaryCandidates) {
        const secImg = fullImg.crop(candBox);
        const secPng = secImg.toPNG();
        const secOcr = await this.recognizePngBuffer(secPng, langHint);
        if (secOcr.ok && secOcr.lines.length >= 4 && this.looksLikeD4TooltipText(secOcr.lines)) {
          matchedSecondaryBox = candBox;
          secondaryCapture = {
            lines: secOcr.lines,
            rawText: secOcr.lines.join('\n'),
            croppedPreviewDataUrl: `data:image/png;base64,${secPng.toString('base64')}`,
            ocrMs: secOcr.ocrMs,
            cropBox: candBox,
          };
          break;
        }
      }

      // If primary turned out to be EQUIPADO and secondary is the BAG/STASH item, swap so primary = NEW item, secondary = EQUIPADO!
      let finalCropBox = cropBox;
      let finalCropPng = cropPng;
      let finalOcr = ocr;
      if (secondaryCapture) {
        const primEquipped = /\bequi\s*pado\b|\bequip\s*ped\b/i.test(ocr.lines.slice(0, 4).join(' '));
        const secEquipped = /\bequi\s*pado\b|\bequip\s*ped\b/i.test(secondaryCapture.lines.slice(0, 4).join(' '));
        if (primEquipped && !secEquipped && matchedSecondaryBox) {
          const prevPrimary: OcrSubCapture = {
            lines: ocr.lines,
            rawText: ocr.lines.join('\n'),
            croppedPreviewDataUrl: `data:image/png;base64,${cropPng.toString('base64')}`,
            ocrMs: ocr.ocrMs,
            cropBox,
          };
          finalCropBox = matchedSecondaryBox;
          finalCropPng = fullImg.crop(matchedSecondaryBox).toPNG();
          finalOcr = {
            ok: true,
            lines: secondaryCapture.lines,
            ocrMs: secondaryCapture.ocrMs,
            ocrLang: ocr.ocrLang,
          };
          secondaryCapture = prevPrimary;
        }
      }

      // Keep lossless full-resolution NativeImage for accurate manual re-cropping!
      const captureId = `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const previewScale = fullSize.width > 1280 ? 1280 / fullSize.width : 1;
      const fullPreview =
        previewScale < 1
          ? fullImg.resize({ width: Math.round(fullSize.width * previewScale), quality: 'good' })
          : fullImg;
      const fullPreviewDataUrl = `data:image/jpeg;base64,${fullPreview.toJPEG(84).toString('base64')}`;

      this.lastCaptureId = captureId;
      this.lastFullImage = fullImg;
      this.lastFullPreviewDataUrl = fullPreviewDataUrl;

      return {
        ok: finalOcr.ok,
        captureId,
        lines: finalOcr.lines,
        rawText: finalOcr.lines.join('\n'),
        croppedPreviewDataUrl: `data:image/png;base64,${finalCropPng.toString('base64')}`,
        fullPreviewDataUrl,
        secondaryCapture,
        ocrMs: finalOcr.ocrMs + (secondaryCapture?.ocrMs || 0),
        ocrLang: finalOcr.ocrLang,
        error: finalOcr.error,
        cropBox: finalCropBox,
        fullSize,
      };
    } catch (err: any) {
      return {
        ok: false,
        lines: [],
        rawText: '',
        croppedPreviewDataUrl: '',
        ocrMs: 0,
        ocrLang: '',
        error: err?.message || 'Error al capturar pantalla',
      };
    }
  }

  /**
   * Re-crop a region from the latest FULL-RESOLUTION capture (when captureId matches)
   * or analyze a provided image dataUrl.
   */
  async analyzeDataUrl(
    dataUrl: string,
    langHint: 'eses' | 'enus' = 'eses',
    cropNorm?: CropRectNormalized,
    captureId?: string
  ): Promise<OcrCaptureResult> {
    try {
      // Use cached FULL-RESOLUTION lossless NativeImage if re-cropping the latest capture!
      const useFullCache = Boolean(captureId && captureId === this.lastCaptureId && this.lastFullImage);
      const img = useFullCache ? this.lastFullImage! : nativeImage.createFromDataURL(dataUrl);
      const fullSize = img.getSize();
      if (fullSize.width < 10 || fullSize.height < 10) {
        return {
          ok: false,
          lines: [],
          rawText: '',
          croppedPreviewDataUrl: '',
          ocrMs: 0,
          ocrLang: '',
          error: 'Imagen no válida o vacía.',
        };
      }

      let cropBox: { x: number; y: number; width: number; height: number };
      if (cropNorm && cropNorm.width > 0.02 && cropNorm.height > 0.02) {
        const x = Math.max(0, Math.min(fullSize.width - 10, Math.round(cropNorm.x * fullSize.width)));
        const y = Math.max(0, Math.min(fullSize.height - 10, Math.round(cropNorm.y * fullSize.height)));
        const width = Math.max(10, Math.min(fullSize.width - x, Math.round(cropNorm.width * fullSize.width)));
        const height = Math.max(10, Math.min(fullSize.height - y, Math.round(cropNorm.height * fullSize.height)));
        cropBox = { x, y, width, height };
      } else {
        cropBox = this.detectTooltipCropBoxes(img).primary;
      }

      const croppedImg = img.crop(cropBox);
      const cropPng = croppedImg.toPNG();
      const ocr = await this.recognizePngBuffer(cropPng, langHint);

      return {
        ok: ocr.ok,
        captureId: useFullCache ? this.lastCaptureId || undefined : captureId,
        lines: ocr.lines,
        rawText: ocr.lines.join('\n'),
        croppedPreviewDataUrl: `data:image/png;base64,${cropPng.toString('base64')}`,
        fullPreviewDataUrl: useFullCache ? this.lastFullPreviewDataUrl || dataUrl : dataUrl,
        ocrMs: ocr.ocrMs,
        ocrLang: ocr.ocrLang,
        error: ocr.error,
        cropBox,
        fullSize,
      };
    } catch (err: any) {
      return {
        ok: false,
        lines: [],
        rawText: '',
        croppedPreviewDataUrl: '',
        ocrMs: 0,
        ocrLang: '',
        error: err?.message || 'Error al analizar la imagen',
      };
    }
  }
}
