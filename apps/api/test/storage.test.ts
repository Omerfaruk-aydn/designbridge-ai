import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { LocalStorage } from '../src/services/storage/local-storage.js';

/**
 * Tests for the LocalStorage adapter (dev/test filesystem storage).
 */

const TEST_DIR = join(tmpdir(), `designbridge-test-${Date.now()}`);
let storage: LocalStorage;

beforeEach(() => {
  storage = new LocalStorage(TEST_DIR);
});

afterEach(async () => {
  try {
    await fs.rm(TEST_DIR, { recursive: true, force: true });
  } catch {
    // ignore
  }
});

describe('LocalStorage', () => {
  it('uploads and downloads JSON roundtrip', async () => {
    const data = { name: 'test', values: [1, 2, 3] };
    const result = await storage.uploadJson('projects/p1/v1/design.json', data);
    expect(result.key).toBe('projects/p1/v1/design.json');

    const downloaded = await storage.downloadJson<typeof data>(result.key);
    expect(downloaded).toEqual(data);
  });

  it('uploads and downloads text roundtrip', async () => {
    const content = '# DESIGN.md\n\nTest content';
    const result = await storage.uploadText('projects/p1/v1/DESIGN.md', content);
    expect(result.key).toBe('projects/p1/v1/DESIGN.md');

    const downloaded = await storage.downloadText(result.key);
    expect(downloaded).toBe(content);
  });

  it('creates nested directories automatically', async () => {
    const deepKey = 'a/b/c/d/e/file.json';
    await storage.uploadJson(deepKey, { ok: true });
    const exists = await storage.exists(deepKey);
    expect(exists).toBe(true);
  });

  it('reports false for non-existent keys', async () => {
    const exists = await storage.exists('does/not/exist.json');
    expect(exists).toBe(false);
  });

  it('overwrites existing files on re-upload', async () => {
    await storage.uploadJson('test.json', { version: 1 });
    await storage.uploadJson('test.json', { version: 2 });
    const downloaded = await storage.downloadJson<{ version: number }>('test.json');
    expect(downloaded.version).toBe(2);
  });
});
