import { describe, it, expect } from 'vitest';

import {
  figmaColorToRGB,
  rgbToHex,
  rgbToCSS,
  hexToRGB,
  figmaPaintToRGB,
  deltaE76,
  rgbToLab,
  categorizeColor,
  suggestColorName,
  type RGB,
} from '../../src/services/parsing/color-utils.js';

describe('Color conversions', () => {
  it('converts Figma 0–1 RGBA to 0–255 RGB', () => {
    expect(figmaColorToRGB({ r: 1, g: 0, b: 0 })).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(figmaColorToRGB({ r: 0.5, g: 0.25, b: 0.75, a: 0.5 })).toEqual({
      r: 128, g: 64, b: 191, a: 0.5,
    });
  });

  it('converts RGB to uppercase hex', () => {
    expect(rgbToHex({ r: 79, g: 70, b: 229, a: 1 })).toBe('#4F46E5');
    expect(rgbToHex({ r: 0, g: 0, b: 0, a: 1 })).toBe('#000000');
    expect(rgbToHex({ r: 255, g: 255, b: 255, a: 1 })).toBe('#FFFFFF');
  });

  it('converts RGB to CSS rgba() string', () => {
    expect(rgbToCSS({ r: 79, g: 70, b: 229, a: 1 })).toBe('rgba(79, 70, 229, 1)');
    expect(rgbToCSS({ r: 0, g: 0, b: 0, a: 0.5 })).toBe('rgba(0, 0, 0, 0.500)');
  });

  it('parses hex strings of varying lengths', () => {
    expect(hexToRGB('#FFF')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(hexToRGB('#4F46E5')).toEqual({ r: 79, g: 70, b: 229, a: 1 });
    expect(hexToRGB('#000000FF')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  });

  it('combines color alpha and paint opacity in figmaPaintToRGB', () => {
    const rgb = figmaPaintToRGB({ r: 1, g: 0, b: 0, a: 0.8 }, 0.5);
    expect(rgb.a).toBeCloseTo(0.4, 5);
    expect(rgb.r).toBe(255);
  });
});

describe('Delta-E (CIE76)', () => {
  it('returns 0 for identical colors', () => {
    const c: RGB = { r: 100, g: 150, b: 200, a: 1 };
    expect(deltaE76(c, c)).toBe(0);
  });

  it('returns a small value for perceptually similar colors', () => {
    const c1: RGB = { r: 79, g: 70, b: 229, a: 1 }; // #4F46E5
    const c2: RGB = { r: 80, g: 71, b: 230, a: 1 }; // nearly identical
    expect(deltaE76(c1, c2)).toBeLessThan(2);
  });

  it('returns a large value for very different colors', () => {
    const red: RGB = { r: 255, g: 0, b: 0, a: 1 };
    const blue: RGB = { r: 0, g: 0, b: 255, a: 1 };
    expect(deltaE76(red, blue)).toBeGreaterThan(20);
  });

  it('produces valid Lab values for a known color', () => {
    const lab = rgbToLab({ r: 255, g: 255, b: 255, a: 1 }); // white
    expect(lab.L).toBeCloseTo(100, 0);
    expect(Math.abs(lab.a)).toBeLessThan(1);
    expect(Math.abs(lab.b)).toBeLessThan(1);
  });
});

describe('Color categorization', () => {
  it('categorizes grayscale as neutral', () => {
    expect(categorizeColor({ r: 128, g: 128, b: 128, a: 1 }, 10)).toBe('neutral');
    expect(categorizeColor({ r: 255, g: 255, b: 255, a: 1 }, 10)).toBe('neutral');
  });

  it('categorizes green as semantic', () => {
    expect(categorizeColor({ r: 22, g: 163, b: 74, a: 1 }, 1)).toBe('semantic');
  });

  it('categorizes red as semantic', () => {
    expect(categorizeColor({ r: 220, g: 38, b: 38, a: 1 }, 1)).toBe('semantic');
  });

  it('categorizes high-usage vivid colors as brand', () => {
    expect(categorizeColor({ r: 79, g: 70, b: 229, a: 1 }, 10)).toBe('brand');
  });

  it('categorizes low-usage non-neutral non-semantic as uncategorized', () => {
    expect(categorizeColor({ r: 79, g: 70, b: 229, a: 1 }, 1)).toBe('uncategorized');
  });
});

describe('suggestColorName', () => {
  it('suggests a familiar palette name for close matches', () => {
    const name = suggestColorName({ r: 79, g: 70, b: 229, a: 1 }); // #4F46E5
    // CIE76 may map this to either indigo or violet (both are close in Lab space);
    // the key assertion is that a familiar palette name is returned, not a hex label.
    expect(name).toMatch(/^(indigo|violet)$/);
  });

  it('suggests a hex-based name for distant colors', () => {
    const name = suggestColorName({ r: 123, g: 45, b: 67, a: 1 });
    expect(name).toMatch(/^color-/);
  });
});
