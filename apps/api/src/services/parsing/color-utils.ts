import type { FigmaRGBA } from './figma-types.js';
import type { ColorCategory } from '@designbridge/shared-types';

/**
 * Color utility functions for the parsing engine.
 *
 * Provides conversions between Figma's 0–1 RGBA format, hex strings, and
 * CSS rgba() strings, plus perceptual color-difference (delta-E) using the
 * CIE76 approximation in Lab space. The delta-E metric is used to cluster
 * visually indistinguishable colors (§11.3 — "delta-E < 2") so that
 * accidental near-duplicates are merged into a single token.
 *
 * No external dependencies — all math implemented from first principles.
 */

export interface RGB {
  r: number; // 0–255
  g: number; // 0–255
  b: number; // 0–255
  a: number; // 0–1
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

// --- Conversions: Figma RGBA (0–1) ↔ RGB (0–255) ↔ hex ↔ css rgba() ---

export function figmaColorToRGB(c: FigmaRGBA): RGB {
  return { r: Math.round(c.r * 255), g: Math.round(c.g * 255), b: Math.round(c.b * 255), a: c.a ?? 1 };
}

export function rgbToHex({ r, g, b }: RGB): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToCSS({ r, g, b, a }: RGB): string {
  const alpha = a % 1 === 0 ? String(Math.round(a)) : a.toFixed(3);
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}

export function hexToRGB(hex: string): RGB {
  let h = hex.replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 4) {
    const a = h[3]! + h[3]!;
    const rgb = hexToRGB(`#${h.slice(0, 3)}`);
    return { ...rgb, a: parseInt(a, 16) / 255 };
  }
  if (h.length === 8) {
    const a = h.slice(6);
    const rgb = hexToRGB(`#${h.slice(0, 6)}`);
    return { ...rgb, a: parseInt(a, 16) / 255 };
  }
  return {
    r: parseInt(h.slice(0, 2) ?? '00', 16),
    g: parseInt(h.slice(2, 4) ?? '00', 16),
    b: parseInt(h.slice(4, 6) ?? '00', 16),
    a: 1,
  };
}

export function figmaPaintToRGB(color: FigmaRGBA, opacity = 1): RGB {
  return {
    r: Math.round(color.r * 255),
    g: Math.round(color.g * 255),
    b: Math.round(color.b * 255),
    a: (color.a ?? 1) * opacity,
  };
}

// --- Perceptual color difference — delta-E (CIE76) ---

function srgbToLinear(c: number): number {
  const cs = c / 255;
  return cs <= 0.04045 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
}

function rgbToXYZ(rgb: RGB): [number, number, number] {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return [
    r * 0.4124564 + g * 0.3575761 + b * 0.1804375,
    r * 0.2126729 + g * 0.7151522 + b * 0.072175,
    r * 0.0193339 + g * 0.119192 + b * 0.9503041,
  ];
}

function xyzToLab(x: number, y: number, z: number): Lab {
  const Xn = 0.95047, Yn = 1.0, Zn = 1.08883;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / Xn);
  const fy = f(y / Yn);
  const fz = f(z / Zn);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function rgbToLab(rgb: RGB): Lab {
  const [x, y, z] = rgbToXYZ(rgb);
  return xyzToLab(x, y, z);
}

/**
 * CIE76 delta-E — perceptual distance between two colors.
 * < 2 = imperceptible to most observers (§11.3 clustering threshold).
 */
export function deltaE76(c1: RGB, c2: RGB): number {
  const lab1 = rgbToLab(c1);
  const lab2 = rgbToLab(c2);
  return Math.sqrt(
    Math.pow(lab1.L - lab2.L, 2) +
      Math.pow(lab1.a - lab2.a, 2) +
      Math.pow(lab1.b - lab2.b, 2),
  );
}

// --- Color categorization (§11.3 + §12.1) ---

const TAILWIND_PALETTE: { name: string; hex: string }[] = [
  { name: 'red', hex: '#EF4444' },
  { name: 'orange', hex: '#F97316' },
  { name: 'amber', hex: '#F59E0B' },
  { name: 'yellow', hex: '#EAB308' },
  { name: 'lime', hex: '#84CC16' },
  { name: 'green', hex: '#22C55E' },
  { name: 'emerald', hex: '#10B981' },
  { name: 'teal', hex: '#14B8A6' },
  { name: 'cyan', hex: '#06B6D4' },
  { name: 'sky', hex: '#0EA5E9' },
  { name: 'blue', hex: '#3B82F6' },
  { name: 'indigo', hex: '#6366F1' },
  { name: 'violet', hex: '#8B5CF6' },
  { name: 'purple', hex: '#A855F7' },
  { name: 'fuchsia', hex: '#D946EF' },
  { name: 'pink', hex: '#EC4899' },
  { name: 'rose', hex: '#F43F5E' },
];

const NEUTRAL_THRESHOLD = 12;

export function categorizeColor(rgb: RGB, usageCount: number): ColorCategory {
  const lab = rgbToLab(rgb);
  if (Math.abs(lab.a) < NEUTRAL_THRESHOLD && Math.abs(lab.b) < NEUTRAL_THRESHOLD) {
    return 'neutral';
  }
  if (lab.a < -10 && lab.b > 5) return 'semantic';
  if (lab.a > 25 && lab.b > 15) return 'semantic';
  if (usageCount >= 5) return 'brand';
  return 'uncategorized';
}

export function suggestColorName(rgb: RGB): string {
  let best = TAILWIND_PALETTE[0]!;
  let bestDE = Infinity;
  for (const entry of TAILWIND_PALETTE) {
    const de = deltaE76(rgb, hexToRGB(entry.hex));
    if (de < bestDE) {
      bestDE = de;
      best = entry;
    }
  }
  if (bestDE < 15) return best.name;
  return `color-${rgbToHex(rgb).slice(1).toLowerCase()}`;
}
