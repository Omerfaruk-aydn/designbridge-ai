#!/usr/bin/env node
/**
 * DesignBridge → Cline Rules Generator
 *
 * Reads .designbridge/design.json and generates a .clinerules file
 * containing all design tokens. Cline reads .clinerules automatically
 * and uses these tokens in every response.
 *
 * Usage:
 *   node scripts/generate-rules.mjs
 *   # → creates/updates .clinerules with current design tokens
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DESIGN_DIR = '.designbridge';
const RULES_FILE = '.clinerules';

function loadJson(file) {
  const path = join(DESIGN_DIR, file);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf-8'));
}

function generate() {
  const doc = loadJson('design.json');
  if (!doc) {
    console.error('✘ .designbridge/design.json bulunamadı. Önce `designbridge sync` çalıştırın.');
    process.exit(1);
  }

  const lines = [
    '# DesignBridge AI — Tasarım Sistemi Tokenları',
    `> ${doc.meta.projectName} · v${doc.meta.version} · Agent-okur tasarım referansı`,
    '> Kod yazarken aşağıdaki tokenları kullan, tahmin etme.',
    '',
  ];

  // Colors
  if (doc.colors?.length) {
    lines.push('## Renkler');
    for (const c of doc.colors) {
      lines.push(`- \`color.${c.name}\`: \`${c.hex}\` — ${c.usageCount} kullanım (${c.category})`);
    }
    lines.push('');
  }

  // Typography
  if (doc.typography?.scale?.length) {
    lines.push('## Tipografi');
    lines.push('| Token | Font | Boyut | Ağırlık | Satır Yüksekliği |');
    lines.push('|---|---|---|---|---|');
    for (const t of doc.typography.scale) {
      lines.push(`| \`${t.name}\` | ${t.fontFamily} | ${t.fontSize}px | ${t.fontWeight} | ${t.lineHeight}px |`);
    }
    lines.push('');
  }

  // Spacing
  if (doc.spacing?.scale?.length) {
    lines.push(`## Spacing\n${doc.spacing.scale.join(', ')} (px)\n`);
  }

  // Border Radius
  if (doc.borderRadius?.length) {
    lines.push('## Border Radius');
    for (const r of doc.borderRadius) {
      lines.push(`- \`radius.${r.name}\`: ${r.value === 9999 ? '9999 (full)' : `${r.value}px`}`);
    }
    lines.push('');
  }

  // Shadows
  if (doc.shadows?.length) {
    lines.push('## Gölgeler');
    for (const s of doc.shadows) {
      lines.push(`- \`${s.name}\`: \`${s.value}\``);
    }
    lines.push('');
  }

  writeFileSync(RULES_FILE, lines.join('\n'), 'utf-8');
  console.log(`✔ ${RULES_FILE} oluşturuldu (${lines.length} satır)`);
  console.log('  Cline bu dosyayı otomatik okur. Tasarım tokenları hazır!');
}

generate();
