import { spawn, ChildProcessWithoutNullStreams } from 'child_process';

/**
 * Map a Sanctuary Codex hotkey string (e.g. "Mouse4", "Alt+MouseRight", "Ctrl+Shift+K", "numadd", "CapsLock")
 * into Win32 Virtual Key codes for read-only GetAsyncKeyState polling (no global hooks, zero game interaction).
 */
export interface ParsedWin32Hotkey {
  vkey: number;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  isMouse: boolean;
}

const NAMED_VKEYS: Record<string, number> = {
  // Mouse buttons
  mouseleft: 0x01,
  mouseright: 0x02,
  mousemiddle: 0x04,
  mouse4: 0x05,
  mouse5: 0x06,
  // Special keys
  backspace: 0x08,
  tab: 0x09,
  enter: 0x0d,
  return: 0x0d,
  pause: 0x13,
  capslock: 0x14,
  space: 0x20,
  pageup: 0x21,
  pagedown: 0x22,
  end: 0x23,
  home: 0x24,
  left: 0x25,
  up: 0x26,
  right: 0x27,
  down: 0x28,
  printscreen: 0x2c,
  insert: 0x2d,
  delete: 0x2e,
  // Numpad
  num0: 0x60,
  num1: 0x61,
  num2: 0x62,
  num3: 0x63,
  num4: 0x64,
  num5: 0x65,
  num6: 0x66,
  num7: 0x67,
  num8: 0x68,
  num9: 0x69,
  nummult: 0x6a,
  numadd: 0x6b,
  numsub: 0x6d,
  numdec: 0x6e,
  numdiv: 0x6f,
  numlock: 0x90,
  scrolllock: 0x91,
  // OEM punctuation (US/ES standard VK codes)
  ';': 0xba,
  '=': 0xbb,
  plus: 0xbb,
  ',': 0xbc,
  '-': 0xbd,
  '.': 0xbe,
  '/': 0xbf,
  '`': 0xc0,
  '[': 0xdb,
  '\\': 0xdc,
  ']': 0xdd,
  "'": 0xde,
};

export function isMouseAccelerator(acc: string): boolean {
  return /(?:^|\+)Mouse(?:Left|Right|Middle|4|5)$/i.test(acc.trim());
}

export function parseHotkeyToWin32(acc: string): ParsedWin32Hotkey | null {
  const parts = acc
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  let ctrl = false;
  let alt = false;
  let shift = false;
  let meta = false;
  let mainToken = '';

  for (let i = 0; i < parts.length; i++) {
    const low = parts[i].toLowerCase();
    if (i < parts.length - 1) {
      if (low === 'commandorcontrol' || low === 'ctrl' || low === 'control') {
        ctrl = true;
        continue;
      }
      if (low === 'alt' || low === 'option') {
        alt = true;
        continue;
      }
      if (low === 'shift') {
        shift = true;
        continue;
      }
      if (low === 'super' || low === 'meta' || low === 'win' || low === 'cmd') {
        meta = true;
        continue;
      }
    }
    mainToken = parts[i];
  }

  if (!mainToken) return null;
  const lowMain = mainToken.toLowerCase();

  let vkey: number | null = null;
  if (NAMED_VKEYS[lowMain] !== undefined) {
    vkey = NAMED_VKEYS[lowMain];
  } else if (/^f([1-9]|1[0-9]|2[0-4])$/.test(lowMain)) {
    const fNum = Number(lowMain.slice(1));
    vkey = 0x6f + fNum; // VK_F1 = 0x70 .. VK_F24 = 0x87
  } else if (/^[a-z]$/.test(lowMain)) {
    vkey = lowMain.toUpperCase().charCodeAt(0); // 0x41..0x5A
  } else if (/^[0-9]$/.test(lowMain)) {
    vkey = lowMain.charCodeAt(0); // 0x30..0x39
  }

  if (vkey === null) return null;
  const isMouse = vkey === 0x01 || vkey === 0x02 || vkey === 0x04 || vkey === 0x05 || vkey === 0x06;
  return { vkey, ctrl, alt, shift, meta, isMouse };
}

const WATCHER_PS_TEMPLATE = `
$ErrorActionPreference = 'Stop'
$cs = @"
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class D4HotkeyPoll {
    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    private static bool IsDown(int vk) {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    public static void Run(int vk, bool reqCtrl, bool reqAlt, bool reqShift, bool reqMeta) {
        bool wasDown = IsDown(vk);
        long lastFireTicks = 0;
        while (true) {
            bool down = IsDown(vk);
            if (down && !wasDown) {
                bool ctrlOk = !reqCtrl || IsDown(0x11);
                bool altOk = !reqAlt || IsDown(0x12);
                bool shiftOk = !reqShift || IsDown(0x10);
                bool metaOk = !reqMeta || IsDown(0x5B) || IsDown(0x5C);
                // If no modifiers required, avoid firing if user pressed Ctrl/Alt/Shift + key unless it's a mouse side/middle button
                bool extraModsOk = true;
                if (!reqCtrl && !reqAlt && !reqShift && !reqMeta && vk > 0x06) {
                    extraModsOk = !IsDown(0x11) && !IsDown(0x12);
                }
                if (ctrlOk && altOk && shiftOk && metaOk && extraModsOk) {
                    long now = DateTime.UtcNow.Ticks;
                    if (now - lastFireTicks > 2500000) { // 250ms debounce
                        lastFireTicks = now;
                        Console.Out.WriteLine("FIRE");
                        Console.Out.Flush();
                    }
                }
            }
            wasDown = down;
            Thread.Sleep(30);
        }
    }
}
"@
Add-Type -TypeDefinition $cs
[Console]::Out.WriteLine("READY")
[Console]::Out.Flush()
[D4HotkeyPoll]::Run(__VK__, $__CTRL__, $__ALT__, $__SHIFT__, $__META__)
`;

/**
 * Lightweight, zero-hook Win32 GetAsyncKeyState watcher used for mouse buttons
 * (MouseMiddle, Mouse4, Mouse5, Mod+MouseLeft/Right) and any keyboard key Electron's globalShortcut rejects.
 */
export class NativeHotkeyWatcher {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private activeSpec: string | null = null;

  start(acc: string, onTrigger: () => void): { ok: boolean; error?: string } {
    this.stop();
    if (process.platform !== 'win32') {
      return { ok: false, error: 'Botones de ratón globales solo soportados en Windows.' };
    }
    const parsed = parseHotkeyToWin32(acc);
    if (!parsed) {
      return { ok: false, error: `Tecla o botón no soportado: ${acc}` };
    }

    const script = WATCHER_PS_TEMPLATE
      .replace('__VK__', String(parsed.vkey))
      .replace('__CTRL__', parsed.ctrl ? 'true' : 'false')
      .replace('__ALT__', parsed.alt ? 'true' : 'false')
      .replace('__SHIFT__', parsed.shift ? 'true' : 'false')
      .replace('__META__', parsed.meta ? 'true' : 'false');

    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    );
    this.proc = child;
    this.activeSpec = acc;

    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      buf += chunk;
      let idx: number;
      while ((idx = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line === 'FIRE') {
          onTrigger();
        }
      }
    });

    child.on('exit', () => {
      if (this.proc === child) {
        this.proc = null;
        this.activeSpec = null;
      }
    });

    return { ok: true };
  }

  stop(): void {
    if (this.proc && !this.proc.killed) {
      try {
        this.proc.kill();
      } catch {
        // Ignore cleanup error
      }
    }
    this.proc = null;
    this.activeSpec = null;
  }

  getActive(): string | null {
    return this.activeSpec;
  }
}
