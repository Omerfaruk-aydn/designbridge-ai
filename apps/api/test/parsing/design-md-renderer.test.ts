import { describe, it, expect } from 'vitest';

import { renderDesignMd } from '../../src/services/parsing/design-md-renderer.js';
import { buildDesignDocument } from '../../src/services/parsing/design-doc-builder.js';
import { designSystemFile, emptyFile } from './fixtures.js';
import type { DesignDocument } from '@designbridge/shared-types';

/**
 * Tests for the DESIGN.md renderer (§12.2).
 */

function buildDoc(file: typeof designSystemFile, fileKey = 'abc123'): DesignDocument {
  const doc = buildDesignDocument({ fileResponse: file, version: 1 });
  doc.meta.figmaFileKey = fileKey;
  return doc;
}

describe('renderDesignMd', () => {
  it('renders a header with project name and version', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('# Test Design System — Agent-Okur Tasarım Referansı');
    expect(md).toContain('v1');
  });

  it('renders a colors table with token names and hex values', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Renkler');
    expect(md).toContain('| Token | Hex | Kullanım |');
    expect(md).toContain('color.');
    expect(md).toContain('#');
  });

  it('renders a typography scale table', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Tipografi Ölçeği');
    expect(md).toContain('Inter');
    expect(md).toContain('px');
  });

  it('renders a spacing scale', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Spacing Ölçeği');
    expect(md).toMatch(/\d+.*\(px\)/);
  });

  it('renders border radius tokens', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Border Radius');
    expect(md).toContain('radius.');
  });

  it('renders shadow/elevation tokens', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Gölgeler / Elevations');
    expect(md).toContain('elevation-');
  });

  it('renders component sections with variants and props', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('## Component: Button/Primary');
    expect(md).toContain('Varyantlar');
    expect(md).toContain('State=Default');
  });

  it('renders a TSX usage example for components', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('```tsx');
    expect(md).toContain('<');
    expect(md).toContain('/>');
  });

  it('renders a footer with source node count and token count', () => {
    const md = renderDesignMd(buildDoc(designSystemFile));
    expect(md).toContain('Kaynak:');
    expect(md).toContain('node');
    expect(md).toContain('token');
    expect(md).toContain('Figma: abc123');
  });

  it('renders a valid (minimal) document for an empty file', () => {
    const md = renderDesignMd(buildDoc(emptyFile));
    expect(md).toContain('# Empty');
    expect(md).toContain('v1');
    // Should not throw or contain undefined
    expect(md).not.toContain('undefined');
  });

  it('is deterministic — same input produces identical output', () => {
    // Fix the generatedAt timestamp so the output is deterministic
    // (buildDesignDocument uses new Date().toISOString() which varies).
    const doc1 = buildDoc(designSystemFile);
    doc1.meta.generatedAt = '2026-07-09T10:00:00Z';
    const doc2 = buildDoc(designSystemFile);
    doc2.meta.generatedAt = '2026-07-09T10:00:00Z';

    expect(renderDesignMd(doc1)).toBe(renderDesignMd(doc2));
  });
});
