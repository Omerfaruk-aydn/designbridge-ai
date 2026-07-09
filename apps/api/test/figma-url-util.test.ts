import { describe, it, expect } from 'vitest';

import { parseFigmaFileKey } from '../src/services/figma-url.util.js';

/**
 * Tests for the Figma URL parser utility (§9.3).
 */

describe('parseFigmaFileKey', () => {
  it('parses a /file/ URL', () => {
    expect(parseFigmaFileKey('https://www.figma.com/file/abc123/My-Design')).toBe('abc123');
  });

  it('parses a /design/ URL', () => {
    expect(parseFigmaFileKey('https://www.figma.com/design/xyz789/Project')).toBe('xyz789');
  });

  it('parses a URL with query parameters', () => {
    expect(
      parseFigmaFileKey('https://www.figma.com/file/abc123/My-Design?node-id=1:2'),
    ).toBe('abc123');
  });

  it('accepts a bare file key', () => {
    expect(parseFigmaFileKey('abc123')).toBe('abc123');
  });

  it('throws on empty input', () => {
    expect(() => parseFigmaFileKey('')).toThrow();
    expect(() => parseFigmaFileKey('   ')).toThrow();
  });

  it('throws on an invalid URL', () => {
    expect(() => parseFigmaFileKey('https://example.com/not-figma')).toThrow();
  });

  it('throws on a non-Figma URL', () => {
    expect(() => parseFigmaFileKey('https://www.google.com/search?q=test')).toThrow();
  });
});
