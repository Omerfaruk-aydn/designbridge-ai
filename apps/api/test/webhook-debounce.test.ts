import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

import {
  shouldProcessWebhook,
  clearDebounce,
  garbageCollectDebounce,
  getDebounceMapSize,
  resetDebounceMap,
} from '../src/services/webhook-debounce.js';

/**
 * Webhook debounce tests (§13.8).
 */
describe('webhook-debounce', () => {
  beforeEach(() => {
    resetDebounceMap();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should process the first webhook for a project', () => {
    const result = shouldProcessWebhook('project-1');
    expect(result).toBe(true);
    expect(getDebounceMapSize()).toBe(1);
  });

  it('should skip a duplicate webhook within the debounce window', () => {
    // First call — processed.
    expect(shouldProcessWebhook('project-2')).toBe(true);

    // Second call within 60 s — skipped.
    expect(shouldProcessWebhook('project-2')).toBe(false);
    expect(getDebounceMapSize()).toBe(1);
  });

  it('should process a webhook after the debounce window expires', () => {
    vi.useFakeTimers();

    // First call at T=0.
    expect(shouldProcessWebhook('project-3')).toBe(true);

    // Advance time to 59 s — still within window.
    vi.advanceTimersByTime(59_000);
    expect(shouldProcessWebhook('project-3')).toBe(false);

    // Advance to 61 s — past the debounce window.
    vi.advanceTimersByTime(2_000);
    expect(shouldProcessWebhook('project-3')).toBe(true);

    vi.useRealTimers();
  });

  it('should handle different projects independently', () => {
    expect(shouldProcessWebhook('project-a')).toBe(true);
    expect(shouldProcessWebhook('project-b')).toBe(true);
    expect(getDebounceMapSize()).toBe(2);

    // Duplicate for project-a skipped, project-b still fresh.
    expect(shouldProcessWebhook('project-a')).toBe(false);
    expect(getDebounceMapSize()).toBe(2);
  });

  it('should clear debounce for a specific project', () => {
    expect(shouldProcessWebhook('project-x')).toBe(true);
    expect(getDebounceMapSize()).toBe(1);

    clearDebounce('project-x');
    expect(getDebounceMapSize()).toBe(0);

    // After clearing, next call should be processed.
    expect(shouldProcessWebhook('project-x')).toBe(true);
  });

  it('should garbage-collect stale entries', () => {
    vi.useFakeTimers();

    expect(shouldProcessWebhook('stale-project')).toBe(true);
    expect(getDebounceMapSize()).toBe(1);

    // Advance past 2 * DEBOUNCE_MS (120 s).
    vi.advanceTimersByTime(125_000);

    const removed = garbageCollectDebounce();
    expect(removed).toBe(1);
    expect(getDebounceMapSize()).toBe(0);

    vi.useRealTimers();
  });

  it('should not garbage-collect fresh entries', () => {
    expect(shouldProcessWebhook('fresh-project')).toBe(true);
    expect(getDebounceMapSize()).toBe(1);

    const removed = garbageCollectDebounce();
    expect(removed).toBe(0);
    expect(getDebounceMapSize()).toBe(1);

    // Clean up.
    clearDebounce('fresh-project');
  });
});
