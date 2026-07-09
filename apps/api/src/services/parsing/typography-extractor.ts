import type { FigmaNode, FigmaTypeStyle } from './figma-types.js';
import type { TypographySchema } from '@designbridge/shared-types';

import { traverseNodes, normalizeStyleName } from './traversal.js';

/**
 * Typography extraction algorithm (§11.3).
 *
 * 1. Walk all visible TEXT nodes, collecting their style properties:
 *    fontFamily, fontSize, fontWeight, lineHeightPx, letterSpacing.
 * 2. Cluster identical combinations and count usage frequency.
 * 3. Select the top N most-used combinations as the "type scale".
 * 4. Sort by font size descending and assign semantic names
 *    (heading-xl, heading-lg, ..., body-md, ..., caption).
 */

/** Maximum number of type styles to include in the scale. */
const MAX_TYPE_STYLES = 8;

/** Minimum usage count to be considered part of the scale. */
const MIN_USAGE = 1;

interface TypeCombo {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  usageCount: number;
  styleName: string | null;
}

/** Signature for deduplication — rounded to avoid float noise. */
function comboKey(s: FigmaTypeStyle): string {
  return [
    s.fontFamily ?? 'unknown',
    Math.round(s.fontSize ?? 16),
    Math.round(s.fontWeight ?? 400),
    Math.round((s.lineHeightPx ?? s.fontSize ?? 16) * 100) / 100,
    Math.round((s.letterSpacing ?? 0) * 1000) / 1000,
  ].join('|');
}

/**
 * Extract the typography scale from a Figma file node tree.
 *
 * @param root   The root document node.
 * @param styles Optional map of Figma published text styles (for naming).
 */
export function extractTypography(
  root: FigmaNode,
  styles?: Record<string, { name: string }>,
): TypographySchema {
  const combos = new Map<string, TypeCombo>();

  traverseNodes(root, (node) => {
    if (node.type !== 'TEXT' || !node.style) return;

    const key = comboKey(node.style);
    const existing = combos.get(key);

    if (existing) {
      existing.usageCount++;
    } else {
      const s = node.style;
      const styleName = node.textStyleId && styles?.[node.textStyleId]
        ? normalizeStyleName(styles[node.textStyleId]!.name)
        : null;

      combos.set(key, {
        fontFamily: s.fontFamily ?? 'unknown',
        fontSize: Math.round(s.fontSize ?? 16),
        fontWeight: s.fontWeight ?? 400,
        lineHeight: Math.round((s.lineHeightPx ?? s.fontSize ?? 16) * 100) / 100,
        letterSpacing: Math.round((s.letterSpacing ?? 0) * 1000) / 1000,
        usageCount: 1,
        styleName,
      });
    }
  });

  // Sort by usage count descending, take top N.
  const ranked = [...combos.values()]
    .filter((c) => c.usageCount >= MIN_USAGE)
    .sort((a, b) => b.usageCount - a.usageCount)
    .slice(0, MAX_TYPE_STYLES);

  // Within the selected set, sort by font size descending for naming.
  ranked.sort((a, b) => b.fontSize - a.fontSize);

  const scale = ranked.map((combo, index) => ({
    name: combo.styleName ?? nameForIndex(index, ranked.length, combo.fontWeight),
    fontFamily: combo.fontFamily,
    fontSize: combo.fontSize,
    fontWeight: combo.fontWeight,
    lineHeight: combo.lineHeight,
    letterSpacing: combo.letterSpacing,
  }));

  return { scale };
}

/**
 * Assign a semantic token name based on position in the sorted scale
 * and font weight (headings tend to be heavier).
 */
function nameForIndex(index: number, total: number, fontWeight: number): string {
  // Heavier weights (600+) in the upper half → heading-*
  // Lighter weights or lower half → body-* / caption
  const isHeading = fontWeight >= 600 && index < total / 2;
  const isCaption = index >= total - 1;

  if (isCaption) return 'caption';
  if (isHeading) {
    const headingSizes = ['xl', 'lg', 'md', 'sm'];
    const headingIdx = Math.min(index, headingSizes.length - 1);
    return `heading-${headingSizes[headingIdx]}`;
  }
  const bodySizes = ['lg', 'md', 'sm'];
  const bodyIdx = Math.min(index, bodySizes.length - 1);
  return `body-${bodySizes[bodyIdx]}`;
}
