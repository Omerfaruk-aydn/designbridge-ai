/**
 * design.json — Agent-readable design format schema.
 *
 * Mirrors the JSON schema documented in
 * `designbridge-ai-proje-spesifikasyonu.md` §12.1.
 *
 * This is the canonical output contract of the DesignBridge AI parsing
 * engine. AI coding agents consume this as machine-priority structured data;
 * a sibling DESIGN.md (human/agent-friendly markdown) is rendered from the
 * same source.
 */

/** Color category bucket used for grouping color tokens. */
export type ColorCategory = 'brand' | 'neutral' | 'semantic' | 'status' | 'uncategorized';

/** A single resolved color token extracted from a Figma file. */
export interface ColorToken {
  /** Human/agent-friendly token name, e.g. `primary`, `primary-hover`. */
  name: string;
  /** Normalized hex value, e.g. `#4F46E5`. */
  hex: string;
  /** CSS rgba() representation including opacity, e.g. `rgba(79, 70, 229, 1)`. */
  rgba: string;
  /** Number of nodes in the Figma file that reference this color. */
  usageCount: number;
  /** Semantic grouping for the color. */
  category: ColorCategory;
}

/** A single entry in the typography scale. */
export interface TypeStyle {
  /** Token name, e.g. `heading-xl`, `body-md`, `caption`. */
  name: string;
  /** Font family, e.g. `Inter`. */
  fontFamily: string;
  /** Font size in pixels. */
  fontSize: number;
  /** CSS font-weight numeric value (e.g. 400, 700). */
  fontWeight: number;
  /** Line height in pixels. */
  lineHeight: number;
  /** Letter spacing in em units (may be negative, e.g. -0.02). */
  letterSpacing: number;
}

/** The full typography section of design.json. */
export interface TypographySchema {
  scale: TypeStyle[];
}

/** A spacing value that does not conform to the inferred scale. */
export interface SpacingInconsistency {
  /** The raw (outlier) spacing value in px. */
  value: number;
  /** How many times the outlier value appears in the file. */
  occurrences: number;
  /** Human-readable remediation suggestion. */
  suggestion: string;
}

/** The full spacing section of design.json. */
export interface SpacingSchema {
  /** Inferred spacing scale in px, ascending, e.g. [4, 8, 12, 16, 24, 32, 48, 64]. */
  scale: number[];
  /** Values that do not fit the scale (governance signal). */
  inconsistencies: SpacingInconsistency[];
}

/** A border-radius token. */
export interface BorderRadiusToken {
  /** Token name, e.g. `sm`, `md`, `full`. */
  name: string;
  /** Radius in px (use 9999 for fully rounded). */
  value: number;
}

/** A shadow/elevation token. */
export interface ShadowToken {
  /** Token name, e.g. `elevation-1`. */
  name: string;
  /** CSS box-shadow value, e.g. `0 1px 2px rgba(0,0,0,0.05)`. */
  value: string;
}

/** A single variant combination of a component (e.g. { state: 'hover', size: 'md' }). */
export interface ComponentVariant {
  [propertyName: string]: string;
}

/** Token references used by a component, grouped by token type. */
export interface ComponentUsedTokens {
  /** Color token names, e.g. ['primary', 'primary-hover']. */
  color?: string[];
  /** Spacing token names, e.g. ['md']. */
  spacing?: string[];
  /** Border-radius token names, e.g. ['md']. */
  borderRadius?: string[];
  /** Typography token names, e.g. ['body-md']. */
  typography?: string[];
}

/** A single component specification extracted from a COMPONENT_SET. */
export interface ComponentSpec {
  /** Component name incl. path, e.g. `Button/Primary`. */
  name: string;
  /** All variant combinations found for the component set. */
  variants: ComponentVariant[];
  /** Design tokens the component references. */
  usedTokens: ComponentUsedTokens;
  /** Inferred React prop candidates, e.g. ['size', 'state', 'disabled']. */
  estimatedProps: string[];
}

/** Metadata block of design.json — provenance + size signals. */
export interface DesignMeta {
  projectName: string;
  figmaFileKey: string;
  /** ISO-8601 generation timestamp. */
  generatedAt: string;
  /** Monotonically increasing snapshot version. */
  version: number;
  /** Number of source nodes consumed from the Figma file. */
  sourceNodeCount: number;
  /** Approximate token count of the produced output (monitoring). */
  approxTokenCount: number;
}

/**
 * The root design.json document.
 * Schema URI: https://designbridge.ai/schema/v1/design.json
 */
export interface DesignDocument {
  $schema: 'https://designbridge.ai/schema/v1/design.json';
  meta: DesignMeta;
  colors: ColorToken[];
  typography: TypographySchema;
  spacing: SpacingSchema;
  borderRadius: BorderRadiusToken[];
  shadows: ShadowToken[];
  components: ComponentSpec[];
}
