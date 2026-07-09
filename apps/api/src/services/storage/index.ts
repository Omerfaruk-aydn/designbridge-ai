import { env, isTest } from '../../config/env.js';
import type { StorageService } from './storage.interface.js';
import { LocalStorage } from './local-storage.js';
import { S3Storage } from './s3-storage.js';

/**
 * Storage service factory.
 *
 * In test/dev (no S3 config) → LocalStorage (filesystem).
 * In production (S3_* env vars present) → S3Storage (S3/R2).
 */

let instance: StorageService | null = null;

/** Get the singleton storage service instance. */
export function getStorage(): StorageService {
  if (instance) return instance;

  const hasS3Config =
    env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY;

  if (hasS3Config && !isTest) {
    instance = new S3Storage({
      bucket: env.S3_BUCKET!,
      region: env.S3_REGION ?? 'auto',
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    });
  } else {
    instance = new LocalStorage(env.STORAGE_LOCAL_DIR);
  }

  return instance;
}

/** Override the storage instance (used by tests to inject a mock). */
export function setStorage(storage: StorageService): void {
  instance = storage;
}

export type { StorageService, StorageUploadResult } from './storage.interface.js';
