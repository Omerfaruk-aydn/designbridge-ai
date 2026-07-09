import type { FigmaNode, FigmaFileResponse, FigmaEffect } from './figma-types.js';
import type {
  DesignDocument,
  DesignMeta,
  BorderRadiusToken,
  ShadowToken,
} from '@designbridge/shared-types';

import { extractColors } from './color-extractor.js';
import { extractTypography } from './typography-extractor.js';
import { extractSpacing } from './spacing-extractor.js';
import { extractComponents, type TokenRegistries } from './component-extractor.js';
import { traverseNodes, countAllNodes } from './traversal.js';

/**
 * Design document builder (§12.1).
 *
 * Orchestrates all extractors (color, typography, spacing, border-radius,
 * shadows, components) and assembles them into a single `DesignDocument` —
 * the canonical `design.json` output contract.
 */

// --- Border radius extraction ---

const BORDER_RADIUS_NAMES = ['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full'];

/**
 * Extract border-radius tokens from the node tree.
 *
 * Collects `cornerRadius` (scalar) and `rectangleCornerRadii` (per-corner)
 * values, deduplicates by value, and assigns sequential names from a
 * standard scale. 9999 is always named `full`.
 */
export function extractBorderRadius(root: FigmaNode): BorderRadiusToken[] {
  const frequencies = new Map<number, number>();

  traverseNodes(root, (node) => {
    if (typeof node.cornerRadius === 'number' && node.cornerRadius >= 0) {
      const r = node.cornerRadius;
      frequencies.set(r, (frequencies.get(r) ?? 0) + 1);
    }
    if (node.rectangleCornerRadii) {
      for (const r of node.rectangleCornerRadii) {
        if (r >= 0) frequencies.set(r, (frequencies.get(r) ?? 0) + 1);
      }
    }
  });

  const sorted = [...frequencies.entries()].sort((a, b) => a[0] - b[0]);

  return sorted.map(([value], i) => ({
    name: value >= 9999 ? 'full' : (BORDER_RADIUS_NAMES[i] ?? `r-${value}`),
    value,
  }));
}

// --- Shadow extraction ---

/** Convert a Figma DROP_SHADOW/INNER_SHADOW effect to a CSS box-shadow string. */
function effectToCSS(effect: FigmaEffect): string {
  const c = effect.color ?? { r: 0, g: 0, b: 0, a: 0.25 };
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const a = (c.a ?? 1).toFixed(3);
  const x = Math.round(effect.offset?.x ?? 0);
  const y = Math.round(effect.offset?.y ?? 0);
  const blur = Math.round(effect.radius ?? 0);
  const spread = Math.round(effect.spread ?? 0);
  const inset = effect.type === 'INNER_SHADOW' ? 'inset ' : '';
  return `${inset}${x}px ${y}px ${blur}px ${spread}px rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Extract shadow/elevation tokens from the node tree.
 *
 * Deduplicates DROP_SHADOW and INNER_SHADOW effects by their CSS
 * representation and names them `elevation-1`, `elevation-2`, etc.
 */
export function extractShadows(root: FigmaNode): ShadowToken[] {
  const seen = new Map<string, number>(); // css → occurrences

  traverseNodes(root, (node) => {
    if (!node.effects) return;
    for (const effect of node.effects) {
      if (effect.type !== 'DROP_SHADOW' && effect.type !== 'INNER_SHADOW') continue;
      if (effect.visible === false) continue;
      const css = effectToCSS(effect);
      seen.set(css, (seen.get(css) ?? 0) + 1);
    }
  });

  const sorted = [...seen.entries()].sort((a, b) => b[1] - a[1]);

  return sorted.map(([css], i) => ({
    name: `elevation-${i + 1}`,
    value: css,
  }));
}

// --- Token count estimation ---

/**
 * Estimate the approximate token count of the serialized design.json.
 *
 * A rough heuristic: ~4 characters per token for English/structured JSON.
 * This is used for the `meta.approxTokenCount` monitoring field and is
 * intentionally conservative (over-estimate slightly).
 */
function estimateTokenCount(doc: DesignDocument): number {
  const json = JSON.stringify(doc);
  return Math.ceil(json.length / 4);
}

// --- Main builder ---

export interface BuildDesignDocParams {
  fileResponse: FigmaFileResponse;
  version: number;
}

/**
 * Build a complete `DesignDocument` from a Figma file API response.
 *
 * Runs all extractors, computes metadata, and returns the canonical
 * design.json structure ready for serialization and storage.
 */
export function buildDesignDocument(params: BuildDesignDocParams): DesignDocument {
  const { fileResponse, version } = params;
  const root = fileResponse.document;
  const styles = fileResponse.styles;

  const colors = extractColors(root, styles);
  const typography = extractTypography(root, styles);
  const spacing = extractSpacing(root);
  const borderRadius = extractBorderRadius(root);
  const shadows = extractShadows(root);

  // Component extraction needs the other token registries for `usedTokens`
  // matching (which colors/spacing/radii/shadows/typography each component uses).
  const registries: TokenRegistries = { colors, typography: typography.scale, spacing, borderRadius, shadows };
  const components = extractComponents(root, registries);

  const sourceNodeCount = countAllNodes(root);

  const meta: DesignMeta = {
    projectName: fileResponse.name,
    figmaFileKey: '', // populated by caller (fileResponse doesn't include it)
    generatedAt: new Date().toISOString(),
    version,
    sourceNodeCount,
    approxTokenCount: 0, // set after full doc is assembled
  };

  // Build with placeholder, then compute token count and patch meta.
  const doc: DesignDocument = {
    $schema: 'https://designbridge.ai/schema/v1/design.json',
    meta,
    colors,
    typography,
    spacing,
    borderRadius,
    shadows,
    components,
  };

  doc.meta.approxTokenCount = estimateTokenCount(doc);

  return doc;
}

