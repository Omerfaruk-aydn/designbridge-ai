import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

import type { StorageService, StorageUploadResult } from './storage.interface.js';

/**
 * S3 / Cloudflare R2 storage adapter (production).
 *
 * Uses the AWS SDK v3 S3 client, which is also compatible with Cloudflare R2
 * (S3-compatible API). The bucket, region, and endpoint are configured via
 * environment variables (§7.4).
 *
 * R2 note: set `S3_ENDPOINT` to your R2 API URL and `S3_REGION` to `auto`.
 */
export class S3Storage implements StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: {
    bucket: string;
    region: string;
    endpoint?: string;
    accessKeyId: string;
    secretAccessKey: string;
  }) {
    this.client = new S3Client({
      region: config.region,
      ...(config.endpoint ? { endpoint: config.endpoint } : {}),
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    this.bucket = config.bucket;
  }

  async uploadJson(key: string, data: unknown): Promise<StorageUploadResult> {
    const body = JSON.stringify(data, null, 2);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: 'application/json',
      }),
    );
    return { key, url: `s3://${this.bucket}/${key}` };
  }

  async uploadText(key: string, content: string): Promise<StorageUploadResult> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: content,
        ContentType: 'text/markdown; charset=utf-8',
      }),
    );
    return { key, url: `s3://${this.bucket}/${key}` };
  }

  async downloadJson<T = unknown>(key: string): Promise<T> {
    const resp = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const body = await resp.Body!.transformToString('utf-8');
    return JSON.parse(body) as T;
  }

  async downloadText(key: string): Promise<string> {
    const resp = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    return resp.Body!.transformToString('utf-8');
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    this.client.destroy();
  }
}
