import type { QueueService, SyncJobPayload } from './queue.interface.js';

/**
 * In-memory queue adapter (dev/test).
 *
 * Processes jobs synchronously within the same process — no Redis required.
 * The handler runs immediately after `enqueueSync` is called, which makes
 * the full sync flow testable end-to-end without external infrastructure.
 */
export class InMemoryQueue implements QueueService {
  private handler: ((payload: SyncJobPayload) => Promise<void>) | null = null;

  async enqueueSync(payload: SyncJobPayload): Promise<void> {
    if (!this.handler) {
      throw new Error('No sync handler registered — call registerSyncHandler first');
    }
    // Run async so the caller's response isn't blocked (mirrors BullMQ behaviour).
    void this.handler(payload).catch((err) => {
      console.error('[InMemoryQueue] sync job failed:', err);
    });
  }

  registerSyncHandler(handler: (payload: SyncJobPayload) => Promise<void>): void {
    this.handler = handler;
  }

  async close(): Promise<void> {
    this.handler = null;
  }
}
