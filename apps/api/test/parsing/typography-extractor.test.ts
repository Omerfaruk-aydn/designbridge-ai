import { describe, it, expect } from 'vitest';

import { extractTypography } from '../../src/services/parsing/typography-extractor.js';
import { designSystemFile, emptyFile } from './fixtures.js';

describe('extractTypography', () => {
  it('extracts all unique text styles from the design system file', () => {
    const { scale } = extractTypography(designSystemFile.document);

    // 5 unique combos: 32px/700, 16px/600, 14px/600 (SM variant), 14px/400, 12px/400
    expect(scale).toHaveLength(5);

    const sizes = scale.map((s) => s.fontSize);
    expect(sizes).toContain(32);
    expect(sizes).toContain(16);
    expect(sizes).toContain(14);
    expect(sizes).toContain(12);
  });

  it('sorts the scale by font size descending', () => {
    const { scale } = extractTypography(designSystemFile.document);
    const sizes = scale.map((s) => s.fontSize);

    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1]!);
    }
  });

  it('extracts all typography properties correctly', () => {
    const { scale } = extractTypography(designSystemFile.document);
    const heading = scale.find((s) => s.fontSize === 32);

    expect(heading).toBeDefined();
    expect(heading!.fontFamily).toBe('Inter');
    expect(heading!.fontWeight).toBe(700);
    expect(heading!.lineHeight).toBe(40);
    expect(heading!.letterSpacing).toBe(-0.02);
  });

  it('assigns heading names to large, heavy styles', () => {
    const { scale } = extractTypography(designSystemFile.document);
    const heading = scale.find((s) => s.fontSize === 32);

    expect(heading!.name).toMatch(/^heading-/);
  });

  it('assigns body names to medium, regular styles', () => {
    const { scale } = extractTypography(designSystemFile.document);
    const body = scale.find((s) => s.fontSize === 14);

    expect(body!.name).toMatch(/^body-/);
  });

  it('assigns caption to the smallest style', () => {
    const { scale } = extractTypography(designSystemFile.document);
    const caption = scale.find((s) => s.fontSize === 12);

    expect(caption!.name).toBe('caption');
  });

  it('deduplicates identical text style combinations', () => {
    const { scale } = extractTypography(designSystemFile.document);
    // 14px/400 appears multiple times (Button/Link label + Card body) but
    // should be a single deduplicated entry. 14px/600 (SM variant label) is
    // a different combo and appears as a separate entry.
    const fourteenRegular = scale.filter((s) => s.fontSize === 14 && s.fontWeight === 400);
    expect(fourteenRegular).toHaveLength(1);
  });

  it('returns an empty scale for an empty file', () => {
    const { scale } = extractTypography(emptyFile.document);
    expect(scale).toEqual([]);
  });

  it('limits the scale to 8 entries', () => {
    // Create a file with 10 unique text styles
    const children = Array.from({ length: 10 }, (_, i) => ({
      id: `text-${i}`,
      name: `Text ${i}`,
      type: 'TEXT' as const,
      characters: 'x',
      style: { fontFamily: 'Inter', fontSize: 12 + i * 2, fontWeight: 400, lineHeightPx: 16 + i * 2, letterSpacing: 0 },
    }));
    const root = {
      id: '0:0', name: 'Doc', type: 'DOCUMENT' as const,
      children: [{ id: '1:1', name: 'Page', type: 'CANVAS' as const, children }],
    };
    const { scale } = extractTypography(root);
    expect(scale.length).toBeLessThanOrEqual(8);
  });

  it('uses Figma style names when available', () => {
    const styles = {
      'TS:1': { name: 'Heading/XL' },
    };
    const root = {
      id: '0:0', name: 'Doc', type: 'DOCUMENT' as const,
      children: [{
        id: '1:1', name: 'Page', type: 'CANVAS' as const,
        children: [{
          id: '2:1', name: 'Title', type: 'TEXT' as const, characters: 'x',
          textStyleId: 'TS:1',
          style: { fontFamily: 'Inter', fontSize: 32, fontWeight: 700, lineHeightPx: 40, letterSpacing: 0 },
        }],
      }],
    };
    const { scale } = extractTypography(root, styles);
    expect(scale[0]!.name).toBe('heading-xl');
  });
});
