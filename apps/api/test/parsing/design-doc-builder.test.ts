import { describe, it, expect } from 'vitest';

import {
  buildDesignDocument,
  extractBorderRadius,
  extractShadows,
} from '../../src/services/parsing/design-doc-builder.js';
import { designSystemFile, emptyFile } from './fixtures.js';

describe('extractBorderRadius', () => {
  it('extracts border-radius values from the design system file', () => {
    const radii = extractBorderRadius(designSystemFile.document);
    const values = radii.map((r) => r.value);

    // 8 (buttons), 9999 (link button), 12 (card)
    expect(values).toContain(8);
    expect(values).toContain(12);
    expect(values).toContain(9999);
  });

  it('names 9999 as "full"', () => {
    const radii = extractBorderRadius(designSystemFile.document);
    const full = radii.find((r) => r.value === 9999);
    expect(full).toBeDefined();
    expect(full!.name).toBe('full');
  });

  it('returns an empty array for an empty file', () => {
    expect(extractBorderRadius(emptyFile.document)).toEqual([]);
  });
});

describe('extractShadows', () => {
  it('extracts drop shadows from the design system file', () => {
    const shadows = extractShadows(designSystemFile.document);
    expect(shadows).toHaveLength(1);
    expect(shadows[0]!.name).toBe('elevation-1');
    expect(shadows[0]!.value).toContain('rgba');
    expect(shadows[0]!.value).toContain('px');
  });

  it('returns an empty array for an empty file', () => {
    expect(extractShadows(emptyFile.document)).toEqual([]);
  });
});

describe('buildDesignDocument', () => {
  it('produces a complete DesignDocument with all sections', () => {
    const doc = buildDesignDocument({ fileResponse: designSystemFile, version: 1 });

    expect(doc.$schema).toBe('https://designbridge.ai/schema/v1/design.json');
    expect(doc.meta.projectName).toBe('Test Design System');
    expect(doc.meta.version).toBe(1);
    expect(doc.meta.sourceNodeCount).toBeGreaterThan(0);
    expect(doc.meta.approxTokenCount).toBeGreaterThan(0);
    expect(doc.meta.generatedAt).toBeTruthy();

    expect(doc.colors.length).toBeGreaterThan(0);
    expect(doc.typography.scale.length).toBeGreaterThan(0);
    expect(doc.spacing.scale.length).toBeGreaterThan(0);
    expect(doc.borderRadius.length).toBeGreaterThan(0);
    expect(doc.shadows.length).toBeGreaterThan(0);

    // Components extracted from COMPONENT_SET nodes (Sprint 3)
    expect(doc.components.length).toBeGreaterThan(0);
  });

  it('includes a valid ISO-8601 timestamp', () => {
    const doc = buildDesignDocument({ fileResponse: designSystemFile, version: 1 });
    expect(new Date(doc.meta.generatedAt).toString()).not.toBe('Invalid Date');
  });

  it('computes approxTokenCount as ~1/4 of serialized JSON length', () => {
    const doc = buildDesignDocument({ fileResponse: designSystemFile, version: 1 });
    const jsonLength = JSON.stringify(doc).length;
    // approxTokenCount is computed before the field itself is serialized into
    // the JSON, so there can be an off-by-one due to the extra digits. We
    // assert it's within 1 token of the post-serialization estimate.
    expect(Math.abs(doc.meta.approxTokenCount - Math.ceil(jsonLength / 4))).toBeLessThanOrEqual(1);
  });

  it('counts all nodes including invisible ones in sourceNodeCount', () => {
    const doc = buildDesignDocument({ fileResponse: designSystemFile, version: 1 });
    // The fixture has: Document, Canvas, 2 Frames, 3 Components, 3+2+1 TEXT nodes, ...
    expect(doc.meta.sourceNodeCount).toBeGreaterThan(10);
  });

  it('produces an empty-but-valid document for an empty file', () => {
    const doc = buildDesignDocument({ fileResponse: emptyFile, version: 1 });

    expect(doc.colors).toEqual([]);
    expect(doc.typography.scale).toEqual([]);
    expect(doc.spacing.scale).toEqual([]);
    expect(doc.borderRadius).toEqual([]);
    expect(doc.shadows).toEqual([]);
    expect(doc.meta.sourceNodeCount).toBe(2); // Document + Canvas
  });

  it('is serializable to JSON without errors', () => {
    const doc = buildDesignDocument({ fileResponse: designSystemFile, version: 1 });
    expect(() => JSON.stringify(doc)).not.toThrow();
  });
});
