import type {
  DesignDocument,
  ComponentSpec,
} from '@designbridge/shared-types';

/**
 * DESIGN.md renderer (§12.2).
 *
 * Converts a `DesignDocument` into a human- and agent-readable Markdown
 * document optimized for LLM consumption. Pure function: same input →
 * identical output, making snapshots deterministic and diff-friendly.
 */

/**
 * Render a complete DESIGN.md string from a DesignDocument.
 */
export function renderDesignMd(doc: DesignDocument): string {
  const lines: string[] = [];

  // --- Header ---
  lines.push(`# ${doc.meta.projectName} — Agent-Okur Tasarım Referansı`);
  lines.push('');
  lines.push(
    `> Bu dosya DesignBridge AI tarafından otomatik üretilmiştir (v${doc.meta.version}, ${doc.meta.generatedAt}).`,
  );
  lines.push('> AI ajanlar: Kod yazarken aşağıdaki token\'ları kullanın, tahmin etmeyin.');
  lines.push('');

  // --- Colors ---
  if (doc.colors.length > 0) {
    lines.push('## Renkler');
    lines.push('');
    lines.push('| Token | Hex | Kullanım |');
    lines.push('|---|---|---|');
    for (const c of doc.colors) {
      lines.push(`| \`color.${c.name}\` | \`${c.hex}\` | ${c.usageCount} kullanım (${c.category}) |`);
    }
    lines.push('');
  }

  // --- Typography ---
  if (doc.typography.scale.length > 0) {
    lines.push('## Tipografi Ölçeği');
    lines.push('');
    lines.push('| İsim | Font | Boyut | Ağırlık | Satır Yüksekliği | Letter Spacing |');
    lines.push('|---|---|---|---|---|---|');
    for (const t of doc.typography.scale) {
      lines.push(
        `| \`${t.name}\` | ${t.fontFamily} | ${t.fontSize}px | ${t.fontWeight} | ${t.lineHeight}px | ${t.letterSpacing}em |`,
      );
    }
    lines.push('');
  }

  // --- Spacing ---
  if (doc.spacing.scale.length > 0) {
    lines.push('## Spacing Ölçeği');
    lines.push('');
    lines.push(`\`${doc.spacing.scale.join(', ')}\` (px)`);
    lines.push('');
    if (doc.spacing.inconsistencies.length > 0) {
      lines.push('### Uyumsuzluklar (grid dışı değerler)');
      lines.push('');
      lines.push('| Değer | Kullanım | Öneri |');
      lines.push('|---|---|---|');
      for (const inc of doc.spacing.inconsistencies) {
        lines.push(`| ${inc.value}px | ${inc.occurrences} | ${inc.suggestion} |`);
      }
      lines.push('');
    }
  }

  // --- Border Radius ---
  if (doc.borderRadius.length > 0) {
    lines.push('## Border Radius');
    lines.push('');
    lines.push('| Token | Değer |');
    lines.push('|---|---|');
    for (const r of doc.borderRadius) {
      lines.push(`| \`radius.${r.name}\` | ${r.value === 9999 ? '9999 (full)' : `${r.value}px`} |`);
    }
    lines.push('');
  }

  // --- Shadows ---
  if (doc.shadows.length > 0) {
    lines.push('## Gölgeler / Elevations');
    lines.push('');
    lines.push('| Token | Değer |');
    lines.push('|---|---|');
    for (const s of doc.shadows) {
      lines.push(`| \`${s.name}\` | \`${s.value}\` |`);
    }
    lines.push('');
  }

  renderComponentsSection(doc, lines);

/**
 * Render all component sections.
 */
function renderComponentsSection(doc: DesignDocument, lines: string[]): void {
  for (const comp of doc.components) {
    lines.push(`## Component: ${comp.name}`);
    lines.push('');

    // Variants — compact `Property=Value` × `Property=Value` notation
    if (comp.variants.length > 0) {
      const variantStrings = comp.variants.map((v) => {
        const entries = Object.entries(v);
        if (entries.length === 0) return 'default';
        return entries.map(([k, val]) => `${k}=${val}`).join(', ');
      });
      lines.push(`- Varyantlar: ${variantStrings.join(' × ')}`);
    }

    // Used tokens
    const tokenParts: string[] = [];
    if (comp.usedTokens.color?.length)
      tokenParts.push(comp.usedTokens.color.map((t) => `color.${t}`).join(', '));
    if (comp.usedTokens.spacing?.length)
      tokenParts.push(comp.usedTokens.spacing.map((t) => `spacing.${t}`).join(', '));
    if (comp.usedTokens.borderRadius?.length)
      tokenParts.push(comp.usedTokens.borderRadius.map((t) => `radius.${t}`).join(', '));
    if (comp.usedTokens.typography?.length)
      tokenParts.push(comp.usedTokens.typography.map((t) => `typography.${t}`).join(', '));
    if (tokenParts.length > 0) lines.push(`- Kullanılan token'lar: ${tokenParts.join(', ')}`);

    // Estimated props
    if (comp.estimatedProps.length > 0) {
      lines.push(`- Tahmini prop'lar: \`${comp.estimatedProps.join('`, `')}\``);
    }

    // Example usage pattern (agent reference)
    lines.push('');
    lines.push('```tsx');
    lines.push('// Örnek kullanım kalıbı (ajan referansı için)');
    lines.push(renderComponentExample(comp));
    lines.push('```');
    lines.push('');
  }
}

/**
 * Render a minimal TSX usage example for a component.
 */
function renderComponentExample(comp: ComponentSpec): string {
  const segments = comp.name.split('/');
  const tagName = (segments[segments.length - 1] ?? comp.name).replace(/[^a-zA-Z0-9]/g, '');
  const props = comp.estimatedProps.slice(0, 3);
  if (props.length === 0) return `<${tagName} />`;
  const propStr = props
    .map((p) => {
      const defaultVal = comp.variants[0]?.[p];
      return `${p}="${defaultVal ?? '...'}"`;
    })
    .join(' ');
  return `<${tagName} ${propStr} />`;
}

/**
 * Render the footer with metadata summary.
 */
function renderFooter(doc: DesignDocument, lines: string[]): void {
  lines.push('---');
  lines.push('');
  lines.push(
    `*Kaynak: ${doc.meta.sourceNodeCount} node · Yaklaşık ${doc.meta.approxTokenCount} token · Figma: ${doc.meta.figmaFileKey || 'N/A'}*`,
  );
  lines.push('');
}

  renderFooter(doc, lines);
  return lines.join('\n');
}
