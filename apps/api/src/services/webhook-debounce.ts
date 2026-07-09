/**
 * Figma webhook debounce helper.
 *
 * Figma fires file-update webhooks on every edit. Without debouncing, rapid
 * consecutive edits to a Figma file would trigger a sync storm. This module
 * provides a 60-second cooldown window (§13.8 — "en az 60 saniyelik bekleme
 * penceresi").
 *
 * Uses a simple in-memory Map with timestamps — lost on process restart,
 * which is acceptable because the window is short (60 s) and a duplicate
 * sync at startup is harmless (checksum-based dedup in the sync pipeline
 * catches it).
 */

/** Minimum interval between processing successive webhooks for a project. */
const DEBOUNCE_MS = 60_000; // 60 seconds

/**
 * In-memory map: projectId → last-processed timestamp (epoch ms).
 * Cleaned periodically by `runGarbageCollection` to prevent unbounded growth.
 */
const lastProcessed = new Map<string, number>();

/**
 * Determine whether an incoming webhook for `projectId` should be processed.
 *
 * Returns `true` if either:
 *  - No webhook for this project has been processed before, OR
 *  - The last processed webhook was more than `DEBOUNCE_MS` ago.
 *
 * Otherwise returns `false` (the webhook should be skipped).
 *
 * **Callers must have already verified the webhook signature** before
 * invoking this function, because it updates internal state (idempotency
 * guard across invocations).
 */
export function shouldProcessWebhook(projectId: string): boolean {
  const now = Date.now();
  const last = lastProcessed.get(projectId);

  if (last === undefined || now - last >= DEBOUNCE_MS) {
    lastProcessed.set(projectId, now);
    return true;
  }

  return false;
}

/**
 * Manually clear the debounce entry for a project.
 *
 * Useful in tests and for administrative overrides (force-sync).
 */
export function clearDebounce(projectId: string): void {
  lastProcessed.delete(projectId);
}

/**
 * Remove stale entries from the debounce map.
 *
 * Entries older than `DEBOUNCE_MS * 2` are safe to evict (they would
 * already pass `shouldProcessWebhook` regardless). Called periodically
 * to prevent memory leaks in long-running processes.
 */
export function garbageCollectDebounce(): number {
  const threshold = Date.now() - DEBOUNCE_MS * 2;
  let removed = 0;

  for (const [key, timestamp] of lastProcessed) {
    if (timestamp < threshold) {
      lastProcessed.delete(key);
      removed++;
    }
  }

  return removed;
}

/**
 * Exposed for testing only — returns the current size of the debounce map.
 */
export function getDebounceMapSize(): number {
  return lastProcessed.size;
}

/**
 * Reset the entire debounce map. Exposed for testing only.
 */
export function resetDebounceMap(): void {
  lastProcessed.clear();
}
