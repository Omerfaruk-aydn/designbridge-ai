import { describe, it, expect } from 'vitest';

import { extractComponents, type TokenRegistries } from '../../src/services/parsing/component-extractor.js';
import { buildDesignDocument } from '../../src/services/parsing/design-doc-builder.js';
import { designSystemFile, emptyFile } from './fixtures.js';
import type { FigmaNode } from '../../src/services/parsing/figma-types.js';

/**
 * Tests for the component / variant extraction algorithm (§11.5).
 */

/** Build token registries from the design system file for matching. */
function registriesFromFile(file: typeof designSystemFile): TokenRegistries {
  const doc = buildDesignDocument({ fileResponse: file, version: 1 });
  return {
    colors: doc.colors,
    typography: doc.typography.scale,
    spacing: doc.spacing,
    borderRadius: doc.borderRadius,
    shadows: doc.shadows,
  };
}

describe('extractComponents', () => {
  it('finds COMPONENT_SET nodes and extracts them', () => {
    const regs = registriesFromFile(designSystemFile);
    const components = extractComponents(designSystemFile.document, regs);
    expect(components.length).toBeGreaterThan(0);

    const button = components.find((c) => c.name === 'Button/Primary');
    expect(button).toBeDefined();
  });

  it('parses variant property combinations from child names', () => {
    const regs = registriesFromFile(designSystemFile);
    const button = extractComponents(designSystemFile.document, regs).find(
      (c) => c.name === 'Button/Primary',
    )!;
    expect(button.variants.length).toBe(3); // Default/MD, Hover/MD, Default/SM

    const defaultMd = button.variants.find((v) => v.State === 'Default' && v.Size === 'MD');
    expect(defaultMd).toBeDefined();
    const hoverMd = button.variants.find((v) => v.State === 'Hover' && v.Size === 'MD');
    expect(hoverMd).toBeDefined();
  });

  it('extracts estimatedProps from componentPropertyDefinitions', () => {
    const regs = registriesFromFile(designSystemFile);
    const button = extractComponents(designSystemFile.document, regs).find(
      (c) => c.name === 'Button/Primary',
    )!;
    expect(button.estimatedProps).toContain('State');
    expect(button.estimatedProps).toContain('Size');
    expect(button.estimatedProps).toContain('Disabled');
  });

  it('matches usedTokens against the color registry', () => {
    const regs = registriesFromFile(designSystemFile);
    const button = extractComponents(designSystemFile.document, regs).find(
      (c) => c.name === 'Button/Primary',
    )!;
    expect(button.usedTokens.color).toBeDefined();
    expect(button.usedTokens.color!.length).toBeGreaterThan(0);
  });

  it('matches usedTokens against the borderRadius registry', () => {
    const regs = registriesFromFile(designSystemFile);
    const button = extractComponents(designSystemFile.document, regs).find(
      (c) => c.name === 'Button/Primary',
    )!;
    expect(button.usedTokens.borderRadius).toBeDefined();
    expect(button.usedTokens.borderRadius!.length).toBeGreaterThan(0);
  });

  it('returns empty array for a file with no component sets', () => {
    const regs = registriesFromFile(emptyFile);
    const components = extractComponents(emptyFile.document, regs);
    expect(components).toEqual([]);
  });

  it('normalizes component names (trims whitespace around slashes)', () => {
    const regs = registriesFromFile(emptyFile);
    const root: FigmaNode = {
      ...emptyFile.document,
      children: [
        {
          id: '1:1', name: 'Page', type: 'CANVAS',
          children: [
            {
              id: '2:1', name: '  Input / Text  ', type: 'COMPONENT_SET',
              componentPropertyDefinitions: { State: { type: 'VARIANT', defaultValue: 'Default' } },
              children: [
                { id: '3:1', name: 'State=Default', type: 'COMPONENT', fills: [] },
              ],
            },
          ],
        },
      ],
    };
    const components = extractComponents(root, regs);
    expect(components[0]!.name).toBe('Input/Text');
  });

  it('creates a default variant when child names lack Property=Value', () => {
    const regs = registriesFromFile(emptyFile);
    const root: FigmaNode = {
      ...emptyFile.document,
      children: [
        {
          id: '1:1', name: 'Page', type: 'CANVAS',
          children: [
            {
              id: '2:1', name: 'Logo', type: 'COMPONENT_SET',
              children: [
                { id: '3:1', name: 'PlainLogo', type: 'COMPONENT', fills: [] },
              ],
            },
          ],
        },
      ],
    };
    const components = extractComponents(root, regs);
    expect(components).toHaveLength(1);
    expect(components[0]!.variants).toHaveLength(1);
    expect(components[0]!.variants[0]).toEqual({});
  });

  it('skips invisible variant children', () => {
    const regs = registriesFromFile(emptyFile);
    const root: FigmaNode = {
      ...emptyFile.document,
      children: [
        {
          id: '1:1', name: 'Page', type: 'CANVAS',
          children: [
            {
              id: '2:1', name: 'Toggle', type: 'COMPONENT_SET',
              componentPropertyDefinitions: { On: { type: 'VARIANT', defaultValue: 'false' } },
              children: [
                { id: '3:1', name: 'On=true', type: 'COMPONENT', fills: [] },
                { id: '3:2', name: 'On=false', type: 'COMPONENT', visible: false, fills: [] },
              ],
            },
          ],
        },
      ],
    };
    const components = extractComponents(root, regs);
    expect(components[0]!.variants).toHaveLength(1);
    expect(components[0]!.variants[0]!.On).toBe('true');
  });
});
