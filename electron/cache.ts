import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export class DiskCache {
  private baseDir: string;

  constructor(customDir?: string) {
    if (customDir) {
      this.baseDir = customDir;
    } else {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { app } = require('electron');
      this.baseDir = path.join(app.getPath('userData'), 'd4-maxroll-cache');
    }
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private filePath(namespace: string, key: string): string {
    const safeNs = String(namespace).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'default';
    const safeKey = String(key).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
    const baseResolved = path.resolve(this.baseDir);
    const dir = path.resolve(baseResolved, safeNs);
    const fp = path.resolve(dir, `${safeKey}.json`);
    if (!fp.startsWith(baseResolved + path.sep)) {
      throw new Error('Ruta de caché inválida');
    }
    fs.mkdirSync(dir, { recursive: true });
    return fp;
  }

  readJson<T>(namespace: string, key: string): T | null {
    try {
      const fp = this.filePath(namespace, key);
      if (!fs.existsSync(fp)) return null;
      const raw = fs.readFileSync(fp, 'utf8');
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  writeJson<T>(namespace: string, key: string, data: T): void {
    const fp = this.filePath(namespace, key);
    const tmp = `${fp}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
    fs.renameSync(tmp, fp);
  }

  writeJsonAsync<T>(namespace: string, key: string, data: T): Promise<void> {
    const fp = this.filePath(namespace, key);
    const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
    const payload = JSON.stringify(data);
    return fs.promises
      .writeFile(tmp, payload, 'utf8')
      .then(() => fs.promises.rename(tmp, fp))
      .catch(() => {
        fs.promises.unlink(tmp).catch(() => {});
      });
  }

  exists(namespace: string, key: string): boolean {
    return fs.existsSync(this.filePath(namespace, key));
  }

  getMtimeMs(namespace: string, key: string): number {
    try {
      return fs.statSync(this.filePath(namespace, key)).mtimeMs;
    } catch {
      return 0;
    }
  }

  clearNamespace(namespace: string): void {
    const dir = path.join(this.baseDir, namespace);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  clearAllData(): void {
    for (const ns of ['tierlists', 'builds', 'gamedb', 'bossloot', 'hub', 'translations']) {
      this.clearNamespace(ns);
    }
  }

  static hashObject(value: unknown): string {
    return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
  }
}
