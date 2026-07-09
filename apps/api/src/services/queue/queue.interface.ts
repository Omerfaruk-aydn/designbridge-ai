/**
 * Job queue interface (§6.2 — BullMQ + Redis).
 *
 * Decouples sync job creation (API route) from sync job execution (worker).
 * Two implementations:
 *  - `InMemoryQueue` — processes jobs synchronously in-process (dev/test)
 *  - `BullMQQueue`   — distributes jobs to worker processes via Redis (prod)
 */

/** Payload for a sync job — everything the worker needs to process it. */
export interface SyncJobPayload {
  jobId: string;
  projectId: string;
}

export interface QueueService {
  /** Enqueue a sync job for processing. */
  enqueueSync(payload: SyncJobPayload): Promise<void>;

  /**
   * Register a handler that processes sync jobs.
   * In the in-memory implementation, this runs synchronously after enqueue.
   * In BullMQ, the worker process subscribes via this method.
   */
  registerSyncHandler(handler: (payload: SyncJobPayload) => Promise<void>): void;

  /** Close the queue connection. */
  close(): Promise<void>;
}
