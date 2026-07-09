import type { FigmaNode, FigmaPaint, FigmaEffect } from './figma-types.js';
import type {
  ColorToken,
  TypeStyle,
  BorderRadiusToken,
  ShadowToken,
  SpacingSchema,
  ComponentSpec,
  ComponentVariant,
  ComponentUsedTokens,
} from '@designbridge/shared-types';

import { traverseNodes } from './traversal.js';
import { figmaPaintToRGB, rgbToHex } from './color-utils.js';

/**
 * Component / variant extraction algorithm (§11.5, §12.1 `components`).
 *
 * In Figma, a **COMPONENT_SET** is a container whose children are individual
 * **COMPONENT** nodes — each representing one variant combination. Variant
 * property values are encoded in the child component's `name` using the
 * `Property=Value, Property=Value` convention (e.g. `State=Hover, Size=MD`).
 *
 * The extractor:
 *  1. Walks the tree to find every COMPONENT_SET node.
 *  2. Parses `componentPropertyDefinitions` to discover variant property
 *     names (→ `estimatedProps`).
 *  3. Parses each child COMPONENT's name into a `ComponentVariant` record.
 *  4. Walks each variant's subtree to discover which design tokens it
 *     references, matching against the already-extracted token registries.
 */

/** Input token registries — produced by the other extractors. */
export interface TokenRegistries {
  colors: ColorToken[];
  typography: TypeStyle[];
  spacing: SpacingSchema;
  borderRadius: BorderRadiusToken[];
  shadows: ShadowToken[];
}

// --- Lookup-map builders (convert token arrays into O(1) lookup by value) ---

function buildColorHexMap(colors: ColorToken[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const c of colors) map.set(c.hex.toLowerCase(), c.name);
  return map;
}

function buildRadiusMap(radii: BorderRadiusToken[]): Map<number, string> {
  const map = new Map<number, string>();
  for (const r of radii) map.set(r.value, r.name);
  return map;
}

function buildShadowMap(shadows: ShadowToken[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const s of shadows) map.set(s.value.replace(/\s+/g, ' ').trim(), s.name);
  return map;
}

function buildTypographyMap(types: TypeStyle[]): Map<string, string> {
  // key: `${fontFamily}|${fontSize}|${fontWeight}` → token name
  const map = new Map<string, string>();
  for (const t of types) {
    const key = `${t.fontFamily}|${t.fontSize}|${t.fontWeight}`;
    if (!map.has(key)) map.set(key, t.name);
  }
  return map;
}

// --- Variant name parser ---
//
// Figma encodes variant property values in the COMPONENT node's `name`:
//   "State=Hover, Size=MD"  →  { State: 'Hover', Size: 'MD' }

const VARIANT_PAIR_RE = /([^=,]+)=([^=,]+)/g;

function parseVariantName(name: string): ComponentVariant {
  const variant: ComponentVariant = {};
  let match: RegExpExecArray | null;
  VARIANT_PAIR_RE.lastIndex = 0;
  while ((match = VARIANT_PAIR_RE.exec(name)) !== null) {
    const key = match[1]!.trim();
    const value = match[2]!.trim();
    if (key) variant[key] = value;
  }
  return variant;
}

// --- Shadow CSS (shared format with design-doc-builder) ---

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

// --- Token collection per subtree ---

interface TokenCollector {
  colorNames: Set<string>;
  spacingNames: Set<string>;
  radiusNames: Set<string>;
  shadowNames: Set<string>;
  typographyNames: Set<string>;
}

function newCollector(): TokenCollector {
  return {
    colorNames: new Set(),
    spacingNames: new Set(),
    radiusNames: new Set(),
    shadowNames: new Set(),
    typographyNames: new Set(),
  };
}

function collectPaintTokenNames(
  paints: FigmaPaint[] | undefined,
  hexMap: Map<string, string>,
  out: Set<string>,
): void {
  if (!paints) return;
  for (const p of paints) {
    if (p.type !== 'SOLID' || p.visible === false || !p.color) continue;
    const hex = rgbToHex(figmaPaintToRGB(p.color, p.opacity ?? 1)).toLowerCase();
    const name = hexMap.get(hex);
    if (name) out.add(name);
  }
}

/**
 * Walk a variant's subtree and collect which design tokens it references.
 */
function collectTokensFromSubtree(
  node: FigmaNode,
  registries: TokenRegistries,
  lookups: {
    colorHex: Map<string, string>;
    radius: Map<number, string>;
    shadow: Map<string, string>;
    typography: Map<string, string>;
  },
): TokenCollector {
  const collector = newCollector();
  const spacingScale = new Set(registries.spacing.scale);

  traverseNodes(node, (n) => {
    // Colors — match fills/strokes by hex
    collectPaintTokenNames(n.fills, lookups.colorHex, collector.colorNames);
    collectPaintTokenNames(n.strokes, lookups.colorHex, collector.colorNames);

    // Border radius
    if (typeof n.cornerRadius === 'number') {
      const name = lookups.radius.get(n.cornerRadius);
      if (name) collector.radiusNames.add(name);
    }
    if (n.rectangleCornerRadii) {
      for (const r of n.rectangleCornerRadii) {
        const name = lookups.radius.get(r);
        if (name) collector.radiusNames.add(name);
      }
    }

    // Shadows
    if (n.effects) {
      for (const eff of n.effects) {
        if (eff.type !== 'DROP_SHADOW' && eff.type !== 'INNER_SHADOW') continue;
        if (eff.visible === false) continue;
        const css = effectToCSS(eff).replace(/\s+/g, ' ').trim();
        const name = lookups.shadow.get(css);
        if (name) collector.shadowNames.add(name);
      }
    }

    // Typography — match TEXT node styles
    if (n.type === 'TEXT' && n.style) {
      const key = `${n.style.fontFamily ?? ''}|${n.style.fontSize ?? ''}|${n.style.fontWeight ?? ''}`;
      const name = lookups.typography.get(key);
      if (name) collector.typographyNames.add(name);
    }

    // Spacing — match auto-layout values against the scale
    for (const v of [n.itemSpacing, n.paddingTop, n.paddingBottom, n.paddingLeft, n.paddingRight]) {
      if (typeof v === 'number' && spacingScale.has(v)) {
        collector.spacingNames.add(String(v));
      }
    }
  });

  return collector;
}

function collectorToUsedTokens(c: TokenCollector): ComponentUsedTokens {
  const used: ComponentUsedTokens = {};
  if (c.colorNames.size > 0) used.color = [...c.colorNames].sort();
  if (c.spacingNames.size > 0) used.spacing = [...c.spacingNames].sort();
  if (c.radiusNames.size > 0) used.borderRadius = [...c.radiusNames].sort();
  if (c.typographyNames.size > 0) used.typography = [...c.typographyNames].sort();
  return used;
}

/**
 * Normalize a Figma COMPONENT_SET name into a clean component path.
 * Keeps `/` path separators (meaningful for §12.1) but trims whitespace.
 */
function normalizeComponentName(name: string): string {
  return name.trim().replace(/\s*\/\s*/g, '/');
}

// --- Main extractor ---

/**
 * Extract component specifications from a Figma file.
 *
 * @param root        The root document node.
 * @param registries  Token registries from the other extractors (for
 *                    `usedTokens` matching).
 * @returns           Array of ComponentSpec, one per COMPONENT_SET found.
 */
export function extractComponents(
  root: FigmaNode,
  registries: TokenRegistries,
): ComponentSpec[] {
  const lookups = {
    colorHex: buildColorHexMap(registries.colors),
    radius: buildRadiusMap(registries.borderRadius),
    shadow: buildShadowMap(registries.shadows),
    typography: buildTypographyMap(registries.typography),
  };

  const specs: ComponentSpec[] = [];

  traverseNodes(root, (node) => {
    if (node.type !== 'COMPONENT_SET') return;

    const componentName = normalizeComponentName(node.name);
    const propDefs = node.componentPropertyDefinitions ?? {};
    const estimatedProps = Object.keys(propDefs);

    const variants: ComponentVariant[] = [];
    const childCollector = newCollector();

    if (node.children) {
      for (const child of node.children) {
        if (child.type !== 'COMPONENT' || child.visible === false) continue;
        const variant = parseVariantName(child.name);
        if (Object.keys(variant).length > 0) variants.push(variant);

        // Aggregate token usage across all variants.
        const sub = collectTokensFromSubtree(child, registries, lookups);
        for (const n of sub.colorNames) childCollector.colorNames.add(n);
        for (const n of sub.spacingNames) childCollector.spacingNames.add(n);
        for (const n of sub.radiusNames) childCollector.radiusNames.add(n);
        for (const n of sub.shadowNames) childCollector.shadowNames.add(n);
        for (const n of sub.typographyNames) childCollector.typographyNames.add(n);
      }
    }

    // If no Property=Value variants were parsed, treat the set as a
    // single (default) variant so the component still appears in output.
    if (variants.length === 0) variants.push({});

    specs.push({
      name: componentName,
      variants,
      usedTokens: collectorToUsedTokens(childCollector),
      estimatedProps,
    });
  });

  return specs;
}

