import { isTest } from '../../config/env.js';
import type { QueueService } from './queue.interface.js';
import { InMemoryQueue } from './in-memory-queue.js';
import { BullMQQueue } from './bullmq-queue.js';

/**
 * Queue service factory.
 *
 * In test → InMemoryQueue (no Redis needed, synchronous processing).
 * In dev/prod → BullMQQueue (Redis-backed, distributed processing).
 */

let instance: QueueService | null = null;

/** Get the singleton queue service instance. */
export function getQueue(): QueueService {
  if (instance) return instance;

  if (isTest) {
    instance = new InMemoryQueue();
  } else {
    instance = new BullMQQueue();
  }

  return instance;
}

/** Override the queue instance (used by tests to inject a mock). */
export function setQueue(queue: QueueService): void {
  instance = queue;
}

export type { QueueService, SyncJobPayload } from './queue.interface.js';
