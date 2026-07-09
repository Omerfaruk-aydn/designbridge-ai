import { describe, it, expect } from 'vitest';

import { extractColors } from '../../src/services/parsing/color-extractor.js';
import { designSystemFile, styledColorsFile, emptyFile, makeNode } from './fixtures.js';

describe('extractColors', () => {
  it('extracts all SOLID colors from the design system file', () => {
    const colors = extractColors(designSystemFile.document);
    const hexes = colors.map((c) => c.hex);

    // #4F46E5 (indigo) + #8B5CF6 (violet) + #3B82F6 (blue) + #FFFFFF + #1F2937 + #6B7280
    // The near-duplicate (#4F46E5 at 0.95 opacity) should be clustered with #4F46E5
    expect(hexes).toContain('#4F46E5');
    expect(hexes).toContain('#8B5CF6');
    expect(hexes).toContain('#3B82F6');
    expect(hexes).toContain('#FFFFFF');
    expect(hexes).toContain('#1F2937');
    expect(hexes).toContain('#6B7280');
  });

  it('clusters near-duplicate colors (delta-E < 2)', () => {
    const colors = extractColors(designSystemFile.document);
    const primary = colors.find((c) => c.hex === '#4F46E5');

    // The primary indigo appears on Button/Primary + Card (with 0.95 opacity) = 2 nodes
    expect(primary).toBeDefined();
    expect(primary!.usageCount).toBeGreaterThanOrEqual(2);
  });

  it('counts usage frequency correctly', () => {
    const colors = extractColors(designSystemFile.document);
    const sorted = [...colors].sort((a, b) => b.usageCount - a.usageCount);

    // The most used color should be white (3 text labels + 1 frame bg = 4)
    expect(sorted[0]!.hex).toBe('#FFFFFF');
    expect(sorted[0]!.usageCount).toBeGreaterThanOrEqual(3);
  });

  it('uses Figma style names when available', () => {
    const colors = extractColors(styledColorsFile.document, styledColorsFile.styles);
    const primary = colors.find((c) => c.hex === '#4F46E5');

    expect(primary).toBeDefined();
    // Style name "primary/500" → normalized to "primary-500"
    expect(primary!.name).toBe('primary-500');
  });

  it('suggests a Tailwind name when no style is referenced', () => {
    const colors = extractColors(styledColorsFile.document, styledColorsFile.styles);
    const green = colors.find((c) => c.hex === '#16A34A');

    expect(green).toBeDefined();
    expect(green!.name).toBe('green');
  });

  it('returns an empty array for an empty file', () => {
    const colors = extractColors(emptyFile.document);
    expect(colors).toEqual([]);
  });

  it('skips invisible nodes', () => {
    const root = makeNode({
      id: '0:0',
      name: 'Doc',
      type: 'DOCUMENT',
      children: [
        makeNode({
          id: '1:1',
          name: 'hidden',
          type: 'RECTANGLE',
          visible: false,
          fills: [{ type: 'SOLID', visible: true, color: { r: 1, g: 0, b: 0 } }],
        }),
      ],
    });
    expect(extractColors(root)).toEqual([]);
  });

  it('skips non-SOLID paints (gradients, images)', () => {
    const root = makeNode({
      id: '0:0',
      name: 'Doc',
      type: 'DOCUMENT',
      children: [
        makeNode({
          id: '1:1',
          name: 'box',
          type: 'RECTANGLE',
          fills: [
            { type: 'GRADIENT_LINEAR' as const, visible: true },
            { type: 'IMAGE' as const, visible: true },
            { type: 'SOLID' as const, visible: true, color: { r: 0, g: 0, b: 1 } },
          ],
        }),
      ],
    });
    const colors = extractColors(root);
    expect(colors).toHaveLength(1);
    expect(colors[0]!.hex).toBe('#0000FF');
  });
});
