import type { FigmaNode } from './figma-types.js';
import type { SpacingSchema, SpacingInconsistency } from '@designbridge/shared-types';

import { traverseNodes } from './traversal.js';

/**
 * Spacing extraction algorithm (§11.3).
 *
 * 1. Walk all visible auto-layout frames (layoutMode !== 'NONE') and
 *    collect paddingLeft/Right/Top/Bottom + itemSpacing values.
 * 2. Build a frequency distribution of all spacing values.
 * 3. Values that are multiples of 4 (the common design-system base unit)
 *    and appear frequently form the "spacing scale".
 * 4. Values that are NOT multiples of 4 are reported as inconsistencies
 *    with a round-to-nearest-4 suggestion — this is the foundation of
 *    the governance feature (§11.3 outlier reporting).
 */

/** Base unit for the spacing grid — 4px is the industry standard. */
const SPACING_BASE = 4;

/** Minimum occurrences for a value to be included in the scale. */
const MIN_SCALE_OCCURRENCES = 1;

/** Spacing value source labels for frequency tracking. */
const SPACING_FIELDS: (keyof FigmaNode)[] = [
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'paddingBottom',
  'itemSpacing',
  'counterAxisSpacing',
];

/**
 * Extract the spacing scale and inconsistencies from a Figma file tree.
 *
 * @param root The root document node.
 */
export function extractSpacing(root: FigmaNode): SpacingSchema {
  const frequencies = new Map<number, number>();

  traverseNodes(root, (node) => {
    // Only auto-layout frames contribute spacing data.
    if (node.layoutMode === 'NONE' || node.layoutMode === undefined) return;

    for (const field of SPACING_FIELDS) {
      const value = node[field] as number | undefined;
      if (typeof value !== 'number' || value < 0) continue;

      frequencies.set(value, (frequencies.get(value) ?? 0) + 1);
    }
  });

  const scale: number[] = [];
  const inconsistencies: SpacingInconsistency[] = [];

  for (const [value, occurrences] of frequencies) {
    if (value % SPACING_BASE === 0) {
      if (occurrences >= MIN_SCALE_OCCURRENCES) {
        scale.push(value);
      }
    } else {
      const nearest = Math.round(value / SPACING_BASE) * SPACING_BASE;
      inconsistencies.push({
        value,
        occurrences,
        suggestion: `Round to ${nearest}px for consistency with the 4px grid`,
      });
    }
  }

  scale.sort((a, b) => a - b);
  inconsistencies.sort((a, b) => b.occurrences - a.occurrences);

  return { scale, inconsistencies };
}
