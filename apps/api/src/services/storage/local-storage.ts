import { promises as fs } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

import type { StorageService, StorageUploadResult } from './storage.interface.js';

/**
 * Local filesystem storage adapter (dev/test).
 *
 * Writes design.json and DESIGN.md files to a temp directory on disk.
 * This lets the full sync flow run without an S3/R2 account — ideal for
 * local development and automated tests.
 */
export class LocalStorage implements StorageService {
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = baseDir ?? join(tmpdir(), 'designbridge-storage');
  }

  async uploadJson(key: string, data: unknown): Promise<StorageUploadResult> {
    const fullPath = join(this.baseDir, key);
    await fs.mkdir(dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, JSON.stringify(data, null, 2), 'utf-8');
    return { key, url: fullPath };
  }

  async uploadText(key: string, content: string): Promise<StorageUploadResult> {
    const fullPath = join(this.baseDir, key);
    await fs.mkdir(dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');
    return { key, url: fullPath };
  }

  async downloadJson<T = unknown>(key: string): Promise<T> {
    const fullPath = join(this.baseDir, key);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw) as T;
  }

  async downloadText(key: string): Promise<string> {
    const fullPath = join(this.baseDir, key);
    return fs.readFile(fullPath, 'utf-8');
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(join(this.baseDir, key));
      return true;
    } catch {
      return false;
    }
  }
}
