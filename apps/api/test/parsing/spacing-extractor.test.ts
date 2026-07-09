import { describe, it, expect } from 'vitest';

import { extractSpacing } from '../../src/services/parsing/spacing-extractor.js';
import { designSystemFile, emptyFile, makeNode } from './fixtures.js';

describe('extractSpacing', () => {
  it('extracts spacing values from auto-layout frames', () => {
    const { scale } = extractSpacing(designSystemFile.document);

    // From the fixtures: 16, 24, 8, 12, 14 (outlier)
    // 4px-grid values: 8, 12, 16, 24
    expect(scale).toContain(8);
    expect(scale).toContain(12);
    expect(scale).toContain(16);
    expect(scale).toContain(24);
  });

  it('sorts the scale ascending', () => {
    const { scale } = extractSpacing(designSystemFile.document);
    for (let i = 1; i < scale.length; i++) {
      expect(scale[i]).toBeGreaterThan(scale[i - 1]!);
    }
  });

  it('reports non-4px-grid values as inconsistencies', () => {
    const { inconsistencies } = extractSpacing(designSystemFile.document);

    // 14px is the outlier (not a multiple of 4)
    const fourteen = inconsistencies.find((i) => i.value === 14);
    expect(fourteen).toBeDefined();
    expect(fourteen!.occurrences).toBeGreaterThanOrEqual(2); // paddingLeft + paddingRight
    expect(fourteen!.suggestion).toContain('16');
  });

  it('does not include outlier values in the scale', () => {
    const { scale, inconsistencies } = extractSpacing(designSystemFile.document);
    for (const inc of inconsistencies) {
      expect(scale).not.toContain(inc.value);
    }
  });

  it('returns empty scale and inconsistencies for an empty file', () => {
    const result = extractSpacing(emptyFile.document);
    expect(result.scale).toEqual([]);
    expect(result.inconsistencies).toEqual([]);
  });

  it('only collects spacing from auto-layout frames', () => {
    const root = makeNode({
      id: '0:0',
      name: 'Doc',
      type: 'DOCUMENT',
      children: [
        // Auto-layout frame — should contribute
        makeNode({
          id: '1:1', name: 'auto', type: 'FRAME',
          layoutMode: 'VERTICAL', paddingLeft: 16, itemSpacing: 8,
        }),
        // Non-auto-layout frame — should NOT contribute
        makeNode({
          id: '1:2', name: 'manual', type: 'FRAME',
          layoutMode: 'NONE', paddingLeft: 20, itemSpacing: 6,
        }),
      ],
    });
    const { scale, inconsistencies } = extractSpacing(root);

    expect(scale).toContain(16);
    expect(scale).toContain(8);
    // 20 and 6 should not appear at all (not collected from non-auto-layout)
    expect(scale).not.toContain(20);
    expect(inconsistencies.find((i) => i.value === 6)).toBeUndefined();
  });

  it('provides a round-to-nearest-4 suggestion for outliers', () => {
    const root = makeNode({
      id: '0:0', name: 'Doc', type: 'DOCUMENT',
      children: [
        makeNode({
          id: '1:1', name: 'frame', type: 'FRAME',
          layoutMode: 'VERTICAL', paddingLeft: 10, paddingRight: 10,
        }),
      ],
    });
    const { inconsistencies } = extractSpacing(root);
    const ten = inconsistencies.find((i) => i.value === 10);
    expect(ten).toBeDefined();
    // 10 is equidistant from 8 and 12; Math.round rounds up → 12
    expect(ten!.suggestion).toContain('12');
  });
});
