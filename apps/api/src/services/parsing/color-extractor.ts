import type { FigmaNode, FigmaPaint, FigmaStyle } from './figma-types.js';
import type { ColorToken } from '@designbridge/shared-types';

import { traverseNodes, normalizeStyleName } from './traversal.js';
import {
  figmaPaintToRGB,
  rgbToHex,
  rgbToCSS,
  deltaE76,
  categorizeColor,
  suggestColorName,
  type RGB,
} from './color-utils.js';

/**
 * Color extraction algorithm (§11.3).
 *
 * 1. Walk all visible nodes, collecting every SOLID fill/stroke paint.
 * 2. Normalize each to an RGB value (combining color alpha × paint opacity).
 * 3. Cluster near-duplicate colors (delta-E < 2) — designers often
 *    accidentally define the same color multiple times.
 * 4. Name each cluster: prefer the Figma style name if the node references
 *    one; otherwise suggest from the Tailwind palette.
 * 5. Count usage frequency per cluster (how many nodes reference it).
 * 6. Categorize (brand / neutral / semantic / uncategorized).
 */

/** Threshold for perceptual clustering — colors closer than this are merged. */
const CLUSTER_DELTA_E = 2;

interface RawColorEntry {
  rgb: RGB;
  styleName: string | null;
}

/**
 * Extract color tokens from a Figma file node tree.
 *
 * @param root     The root document node.
 * @param styles   Optional map of Figma published styles (for naming).
 * @returns        Sorted array of ColorToken (highest usage first).
 */
export function extractColors(
  root: FigmaNode,
  styles?: Record<string, FigmaStyle>,
): ColorToken[] {
  const rawColors: RawColorEntry[] = [];

  traverseNodes(root, (node) => {
    collectPaintColors(node.fills, node.fillStyleId, styles, rawColors);
    collectPaintColors(node.strokes, node.strokeStyleId, styles, rawColors);
  });

  const clusters = clusterColors(rawColors);
  const tokens = clusters.map((c) => buildToken(c));

  // Sort by usage count descending — most-used colors are the "real"
  // design-system colors; rare ones are likely one-off exceptions.
  tokens.sort((a, b) => b.usageCount - a.usageCount);

  return tokens;
}

/** Collect SOLID paints from a fill/stroke array into the raw entries list. */
function collectPaintColors(
  paints: FigmaPaint[] | undefined,
  styleId: string | undefined,
  styles: Record<string, FigmaStyle> | undefined,
  out: RawColorEntry[],
): void {
  if (!paints) return;

  const styleName = styleId && styles?.[styleId]
    ? normalizeStyleName(styles[styleId]!.name)
    : null;

  for (const paint of paints) {
    if (paint.type !== 'SOLID') continue;
    if (paint.visible === false) continue;
    if (!paint.color) continue;

    out.push({
      rgb: figmaPaintToRGB(paint.color, paint.opacity ?? 1),
      styleName,
    });
  }
}

/** A cluster of perceptually similar colors. */
interface ColorCluster {
  rgb: RGB; // representative color (first encountered)
  usageCount: number;
  styleNames: Set<string>;
}

/**
 * Group raw color entries into clusters using delta-E < 2.
 *
 * Simple greedy clustering: each new color is added to the first existing
 * cluster it's within threshold of, or starts a new cluster. This is O(n×k)
 * where k is the number of clusters — fine for the typical file size
 * (hundreds, not millions, of paint references).
 */
function clusterColors(entries: RawColorEntry[]): ColorCluster[] {
  const clusters: ColorCluster[] = [];

  for (const entry of entries) {
    let matched = false;

    for (const cluster of clusters) {
      if (deltaE76(entry.rgb, cluster.rgb) < CLUSTER_DELTA_E) {
        cluster.usageCount++;
        if (entry.styleName) cluster.styleNames.add(entry.styleName);
        matched = true;
        break;
      }
    }

    if (!matched) {
      clusters.push({
        rgb: entry.rgb,
        usageCount: 1,
        styleNames: new Set(entry.styleName ? [entry.styleName] : []),
      });
    }
  }

  return clusters;
}

/** Build a ColorToken from a cluster. */
function buildToken(cluster: ColorCluster): ColorToken {
  const { rgb, usageCount, styleNames } = cluster;

  // Prefer the shortest style name; fall back to a Tailwind suggestion.
  let name: string;
  if (styleNames.size > 0) {
    const sorted = [...styleNames].sort((a, b) => a.length - b.length);
    name = sorted[0]!;
  } else {
    name = suggestColorName(rgb);
  }

  return {
    name,
    hex: rgbToHex(rgb),
    rgba: rgbToCSS(rgb),
    usageCount,
    category: categorizeColor(rgb, usageCount),
  };
}
