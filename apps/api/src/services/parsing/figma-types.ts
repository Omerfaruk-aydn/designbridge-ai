/**
 * Figma REST API node type definitions.
 *
 * Minimal but faithful subset of the Figma file API response structure
 * (`GET /v1/files/:key`). Only the fields consumed by the parsing engine
 * are typed — geometry, plugin data and other noise are intentionally
 * omitted to keep the surface small and the token budget tight (§11.4).
 *
 * Reference: https://www.figma.com/developers/api#files
 */

/** Node type enum — the `type` field on every Figma node. */
export type FigmaNodeType =
  | 'DOCUMENT'
  | 'CANVAS'
  | 'FRAME'
  | 'GROUP'
  | 'SECTION'
  | 'COMPONENT'
  | 'COMPONENT_SET'
  | 'INSTANCE'
  | 'TEXT'
  | 'RECTANGLE'
  | 'ELLIPSE'
  | 'LINE'
  | 'VECTOR'
  | 'STAR'
  | 'POLYGON'
  | 'BOOLEAN_OPERATION';

/** RGBA color as returned by the Figma API. */
export interface FigmaRGBA {
  r: number; // 0–1
  g: number; // 0–1
  b: number; // 0–1
  a?: number; // 0–1, defaults to 1
}

/** A single paint (fill or stroke) applied to a node. */
export interface FigmaPaint {
  type: 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'GRADIENT_DIAMOND' | 'IMAGE' | 'EMOJI';
  visible?: boolean;
  opacity?: number; // 0–1, applies to the paint layer
  color?: FigmaRGBA; // present for SOLID paints
}

/** A fill/stroke style reference. */
export interface FigmaPaintOverride {
  type: FigmaPaint['type'];
  visible?: boolean;
  opacity?: number;
  color?: FigmaRGBA;
  blendMode?: string;
}

/** Type-style object attached to TEXT nodes and style definitions. */
export interface FigmaTypeStyle {
  fontFamily?: string;
  fontPostScriptName?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeightPx?: number;
  lineHeightPercent?: number;
  lineHeightPercentFontSize?: number;
  lineHeightUnit?: 'PIXELS' | 'PERCENT' | 'AUTO';
  letterSpacing?: number;
  textAlignHorizontal?: 'LEFT' | 'RIGHT' | 'CENTER' | 'JUSTIFIED';
  textAlignVertical?: 'TOP' | 'CENTER' | 'BOTTOM';
  textCase?: 'ORIGINAL' | 'UPPER' | 'LOWER' | 'TITLE';
  textDecoration?: 'NONE' | 'STRICKETHROUGH' | 'UNDERLINE';
}

/** Layout mode for auto-layout frames. */
export type LayoutMode = 'NONE' | 'HORIZONTAL' | 'VERTICAL';

/** Effect (shadow/blur) on a node. */
export interface FigmaEffect {
  type: 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
  visible?: boolean;
  radius?: number;
  color?: FigmaRGBA;
  offset?: { x: number; y: number };
  spread?: number;
  blendMode?: string;
}

/** Corner radius — either a single number or per-corner object. */
export type CornerRadius = number | {
  topLeft: number;
  topRight: number;
  bottomRight: number;
  bottomLeft: number;
};

/**
 * The base shape of every Figma node. Union-narrowed by `type` in
 * downstream extractors, but we keep it as a flat interface here for
 * traversal simplicity.
 */
export interface FigmaNode {
  id: string;
  name: string;
  type: FigmaNodeType;
  visible?: boolean;
  children?: FigmaNode[];

  // Paints
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;

  // Style references (IDs into FigmaFileResponse.styles)
  fillStyleId?: string;
  strokeStyleId?: string;
  textStyleId?: string;
  effectStyleId?: string;

  // Typography (TEXT nodes)
  style?: FigmaTypeStyle;
  characters?: string;

  // Auto-layout (FRAME / COMPONENT / COMPONENT_SET / INSTANCE)
  layoutMode?: LayoutMode;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  itemSpacing?: number;
  counterAxisSpacing?: number;

  // Corner radius
  cornerRadius?: CornerRadius;
  rectangleCornerRadii?: [number, number, number, number];

  // Effects
  effects?: FigmaEffect[];

  // Component metadata
  componentId?: string;
  componentPropertyDefinitions?: Record<string, {
    type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'VARIANT';
    defaultValue: string | boolean;
    preferredValues?: unknown[];
  }>;
}

/** A published style definition (color, text, effect). */
export interface FigmaStyle {
  id: string;
  name: string;
  styleType: 'FILL' | 'TEXT' | 'EFFECT' | 'GRID';
  description?: string;
  node?: FigmaNode;
}

/** A published component metadata entry (top-level `components` map). */
export interface FigmaComponentMeta {
  key: string;
  name: string;
  description?: string;
  componentSetId?: string;
}

/** A published component-set metadata entry (top-level `componentSets` map). */
export interface FigmaComponentSetMeta {
  key: string;
  name: string;
}

/**
 * The full `GET /v1/files/:key` response envelope.
 *
 * Models the `document` tree, `styles` map, and `components`/`componentSets`
 * maps. The component extractor uses both the node tree (to find
 * COMPONENT_SET nodes with their variant children) and the top-level
 * metadata maps (for canonical naming).
 */
export interface FigmaFileResponse {
  name: string;
  lastModified: string;
  editorType: string;
  thumbnailUrl?: string;
  version: string;
  document: FigmaNode;
  styles?: Record<string, FigmaStyle>;
  components?: Record<string, FigmaComponentMeta>;
  componentSets?: Record<string, FigmaComponentSetMeta>;
}
