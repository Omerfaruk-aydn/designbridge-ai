import type { FigmaNode, FigmaFileResponse } from '../../src/services/parsing/figma-types.js';

/**
 * Test fixtures — mock Figma node trees that mimic the real API response
 * structure. Used by all parsing extractor tests so they can run without
 * a live Figma connection or network access.
 */

/** Helper: create a SOLID paint fill from 0–255 RGB. */
function solid(r: number, g: number, b: number, a = 1, opacity = 1) {
  return { type: 'SOLID' as const, visible: true, opacity, color: { r: r / 255, g: g / 255, b: b / 255, a } };
}

/**
 * A small design system with known colors, typography, spacing, border radii,
 * and shadows. Tests assert against these known values.
 */
export const designSystemFile: FigmaFileResponse = {
  name: 'Test Design System',
  lastModified: '2026-07-09T10:00:00Z',
  editorType: 'figma',
  version: '1',
  document: {
    id: '0:0',
    name: 'Document',
    type: 'DOCUMENT',
    children: [
      {
        id: '1:1',
        name: 'Page 1',
        type: 'CANVAS',
        children: [
          {
            id: '2:1',
            name: 'Buttons',
            type: 'FRAME',
            layoutMode: 'VERTICAL',
            paddingLeft: 16,
            paddingRight: 16,
            paddingTop: 24,
            paddingBottom: 24,
            itemSpacing: 8,
            cornerRadius: 8,
            fills: [solid(255, 255, 255)],
            children: [
              {
                id: '3:1',
                name: 'Button/Primary',
                type: 'COMPONENT',
                cornerRadius: 8,
                fills: [solid(79, 70, 229)],
                effects: [{ type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 1 }, radius: 2, spread: 0 }],
                children: [
                  { id: '4:1', name: 'Label', type: 'TEXT', characters: 'Click me', style: { fontFamily: 'Inter', fontSize: 16, fontWeight: 600, lineHeightPx: 24, letterSpacing: 0 }, fills: [solid(255, 255, 255)] },
                ],
              },
              {
                id: '3:2',
                name: 'Button/Secondary',
                type: 'COMPONENT',
                cornerRadius: 8,
                fills: [solid(139, 92, 246)],
                children: [
                  { id: '4:2', name: 'Label', type: 'TEXT', characters: 'Click me', style: { fontFamily: 'Inter', fontSize: 16, fontWeight: 600, lineHeightPx: 24, letterSpacing: 0 }, fills: [solid(255, 255, 255)] },
                ],
              },
              {
                id: '3:3',
                name: 'Button/Link',
                type: 'COMPONENT',
                cornerRadius: 9999,
                fills: [solid(59, 130, 246)],
                children: [
                  { id: '4:3', name: 'Label', type: 'TEXT', characters: 'Learn more', style: { fontFamily: 'Inter', fontSize: 14, fontWeight: 400, lineHeightPx: 20, letterSpacing: 0 }, fills: [solid(59, 130, 246)] },
                ],
              },
            ],
          },
          {
            id: '2:2',
            name: 'Card',
            type: 'FRAME',
            layoutMode: 'VERTICAL',
            paddingLeft: 14,
            paddingRight: 14,
            paddingTop: 16,
            paddingBottom: 16,
            itemSpacing: 12,
            cornerRadius: 12,
            fills: [solid(79, 70, 229, 1, 0.95)],
            children: [
              { id: '5:1', name: 'Title', type: 'TEXT', characters: 'Card Title', style: { fontFamily: 'Inter', fontSize: 32, fontWeight: 700, lineHeightPx: 40, letterSpacing: -0.02 }, fills: [solid(31, 41, 55)] },
              { id: '5:2', name: 'Body', type: 'TEXT', characters: 'Card body text', style: { fontFamily: 'Inter', fontSize: 14, fontWeight: 400, lineHeightPx: 20, letterSpacing: 0 }, fills: [solid(107, 114, 128)] },
              { id: '5:3', name: 'Caption', type: 'TEXT', characters: 'Last updated', style: { fontFamily: 'Inter', fontSize: 12, fontWeight: 400, lineHeightPx: 16, letterSpacing: 0 }, fills: [solid(107, 114, 128)] },
            ],
          },
          {
            id: '2:3',
            name: 'Button/Primary',
            type: 'COMPONENT_SET',
            componentPropertyDefinitions: {
              State: { type: 'VARIANT', defaultValue: 'Default' },
              Size: { type: 'VARIANT', defaultValue: 'MD' },
              Disabled: { type: 'BOOLEAN', defaultValue: false },
            },
            children: [
              {
                id: '3:4', name: 'State=Default, Size=MD', type: 'COMPONENT',
                cornerRadius: 8, fills: [solid(79, 70, 229)],
                layoutMode: 'HORIZONTAL', itemSpacing: 8, paddingLeft: 16, paddingRight: 16,
                children: [
                  { id: '4:4', name: 'Label', type: 'TEXT', characters: 'Click', style: { fontFamily: 'Inter', fontSize: 16, fontWeight: 600, lineHeightPx: 24, letterSpacing: 0 }, fills: [solid(255, 255, 255)] },
                ],
              },
              {
                id: '3:5', name: 'State=Hover, Size=MD', type: 'COMPONENT',
                cornerRadius: 8, fills: [solid(67, 56, 202)],
                children: [
                  { id: '4:5', name: 'Label', type: 'TEXT', characters: 'Click', style: { fontFamily: 'Inter', fontSize: 16, fontWeight: 600, lineHeightPx: 24, letterSpacing: 0 }, fills: [solid(255, 255, 255)] },
                ],
              },
              {
                id: '3:6', name: 'State=Default, Size=SM', type: 'COMPONENT',
                cornerRadius: 6, fills: [solid(79, 70, 229)],
                children: [
                  { id: '4:6', name: 'Label', type: 'TEXT', characters: 'Click', style: { fontFamily: 'Inter', fontSize: 14, fontWeight: 600, lineHeightPx: 20, letterSpacing: 0 }, fills: [solid(255, 255, 255)] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  styles: {
    'S:1': { id: 'S:1', name: 'Brand/Primary', styleType: 'FILL' },
    'S:2': { id: 'S:2', name: 'Brand/Secondary', styleType: 'FILL' },
  },
};

/** A minimal file with no useful design data (empty canvas). */
export const emptyFile: FigmaFileResponse = {
  name: 'Empty',
  lastModified: '2026-07-09T10:00:00Z',
  editorType: 'figma',
  version: '1',
  document: {
    id: '0:0',
    name: 'Document',
    type: 'DOCUMENT',
    children: [{ id: '1:1', name: 'Page 1', type: 'CANVAS' }],
  },
};

/** A file with style-referenced colors (to test Figma style name usage). */
export const styledColorsFile: FigmaFileResponse = {
  name: 'Styled Colors',
  lastModified: '2026-07-09T10:00:00Z',
  editorType: 'figma',
  version: '1',
  document: {
    id: '0:0',
    name: 'Document',
    type: 'DOCUMENT',
    children: [
      {
        id: '1:1',
        name: 'Page',
        type: 'CANVAS',
        children: [
          { id: '2:1', name: 'Box', type: 'RECTANGLE', fills: [solid(79, 70, 229)], fillStyleId: 'S:1' },
          { id: '2:2', name: 'Box2', type: 'RECTANGLE', fills: [solid(79, 70, 229)], fillStyleId: 'S:1' },
          { id: '2:3', name: 'Box3', type: 'RECTANGLE', fills: [solid(22, 163, 74)] },
        ],
      },
    ],
  },
  styles: {
    'S:1': { id: 'S:1', name: 'primary/500', styleType: 'FILL' },
  },
};

/** Create a FigmaNode with partial fields for test customization. */
export function makeNode(
  partial: Partial<FigmaNode> & { id: string; name: string; type: FigmaNode['type'] },
): FigmaNode {
  return partial as FigmaNode;
}
