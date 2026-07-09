/**
 * Storage service interface (§6.2 — S3/R2 object storage).
 *
 * Stores design.json and DESIGN.md snapshot files. Two implementations:
 *  - `LocalStorage` — writes to the local filesystem (dev/test)
 *  - `S3Storage`    — uploads to S3/Cloudflare R2 (production)
 *
 * The factory in `index.ts` picks the right one based on env config.
 */

/** Result of uploading a file to storage. */
export interface StorageUploadResult {
  /** The storage key / path where the file was written. */
  key: string;
  /** A URL or path that can be used to retrieve the file. */
  url: string;
}

export interface StorageService {
  /**
   * Upload a JSON document to storage.
   * @param key   Storage key (e.g. `projects/{projectId}/v{version}/design.json`)
   * @param data  The JSON-serializable object to store.
   */
  uploadJson(key: string, data: unknown): Promise<StorageUploadResult>;

  /**
   * Upload a Markdown document to storage.
   * @param key       Storage key (e.g. `projects/{projectId}/v{version}/DESIGN.md`)
   * @param content   The markdown string to store.
   */
  uploadText(key: string, content: string): Promise<StorageUploadResult>;

  /**
   * Download and parse a JSON document from storage.
   * @param key  Storage key.
   * @returns    The parsed JSON object.
   */
  downloadJson<T = unknown>(key: string): Promise<T>;

  /**
   * Download a text document from storage.
   * @param key  Storage key.
   * @returns    The raw text content.
   */
  downloadText(key: string): Promise<string>;

  /** Check whether a key exists in storage. */
  exists(key: string): Promise<boolean>;
}
