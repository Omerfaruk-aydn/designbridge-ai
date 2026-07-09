import { Queue, Worker } from 'bullmq';

import { env } from '../../config/env.js';
import type { QueueService, SyncJobPayload } from './queue.interface.js';

/**
 * BullMQ queue adapter (production).
 *
 * Distributes sync jobs across worker processes via Redis. The queue
 * survives process restarts and supports retries, concurrency, and
 * dead-letter handling (§6.2, §7.2).
 */

const QUEUE_NAME = 'sync-jobs';

export class BullMQQueue implements QueueService {
  private readonly queue: Queue<SyncJobPayload>;
  private worker: Worker<SyncJobPayload> | null = null;

  constructor(redisUrl?: string) {
    const connection = parseRedisUrl(redisUrl ?? env.REDIS_URL ?? 'redis://localhost:6379');
    this.queue = new Queue<SyncJobPayload>(QUEUE_NAME, { connection });
  }

  async enqueueSync(payload: SyncJobPayload): Promise<void> {
    await this.queue.add('sync', payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    });
  }

  registerSyncHandler(handler: (payload: SyncJobPayload) => Promise<void>): void {
    if (this.worker) this.worker.close();

    this.worker = new Worker<SyncJobPayload>(
      QUEUE_NAME,
      async (job) => handler(job.data),
      { connection: this.queue.opts.connection },
    );
  }

  async close(): Promise<void> {
    await this.worker?.close();
    await this.queue.close();
  }
}

/** Parse a Redis URL into the connection options BullMQ expects. */
function parseRedisUrl(url: string): { host: string; port: number; password?: string } {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parseInt(parsed.port || '6379', 10),
    ...(parsed.password ? { password: parsed.password } : {}),
  };
}
