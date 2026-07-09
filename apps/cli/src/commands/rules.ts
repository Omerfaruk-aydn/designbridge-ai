import type { Command } from 'commander';
import { writeFileSync } from 'node:fs';
import chalk from 'chalk';
import { requireAuth, requireProject } from './helpers.js';
import { getLatestSnapshot } from '../lib/api-client.js';

export function registerRulesCommand(program: Command): void {
  program
    .command('rules')
    .description('.clinerules dosyası oluştur — Cline/Claude Code tasarım tokenlarını otomatik okur')
    .action(async () => {
      requireAuth();
      const config = requireProject();

      try {
        const snap = await getLatestSnapshot(config.projectId);
        const doc = snap.designJson as {
          meta?: { projectName: string; version: number };
          colors?: { name: string; hex: string; usageCount: number; category: string }[];
          typography?: { scale: { name: string; fontFamily: string; fontSize: number; fontWeight: number; lineHeight: number }[] };
          spacing?: { scale: number[] };
          borderRadius?: { name: string; value: number }[];
          shadows?: { name: string; value: string }[];
        };

        const lines: string[] = [
          `# ${doc.meta?.projectName ?? 'DesignBridge'} — Tasarım Sistemi Tokenları`,
          `> v${doc.meta?.version ?? '?'} · Agent-okur tasarım referansı`,
          '> Kod yazarken aşağıdaki tokenları kullan, tahmin etme.',
          '',
        ];

        if (doc.colors?.length) {
          lines.push('## Renkler');
          for (const c of doc.colors) {
            lines.push(`- \`color.${c.name}\`: \`${c.hex}\` — ${c.category} (${c.usageCount}x)`);
          }
          lines.push('');
        }

        if (doc.typography?.scale?.length) {
          lines.push('## Tipografi');
          lines.push('| Token | Font | Boyut | Ağırlık | Yükseklik |');
          lines.push('|---|---|---|---|---|');
          for (const t of doc.typography.scale) {
            lines.push(`| \`${t.name}\` | ${t.fontFamily} | ${t.fontSize}px | ${t.fontWeight} | ${t.lineHeight}px |`);
          }
          lines.push('');
        }

        lines.push('## Spacing');
        lines.push(`\`${(doc.spacing?.scale ?? []).join(', ')}\` (px)`);
        lines.push('');

        if (doc.borderRadius?.length) {
          lines.push('## Border Radius');
          for (const r of doc.borderRadius) {
            lines.push(`- \`radius.${r.name}\`: ${r.value === 9999 ? '9999 (full)' : `${r.value}px`}`);
          }
          lines.push('');
        }

        writeFileSync('.clinerules', lines.join('\n'), 'utf-8');
        console.log(chalk.green(`✔ .clinerules oluşturuldu (${lines.length} satır)`));
        console.log(chalk.cyan('  Cline bu dosyayı otomatik okur. Tasarım tokenları kullanıma hazır!'));
      } catch (err) {
        console.error(chalk.red(`✘ ${err instanceof Error ? err.message : 'Hata'}`));
        process.exit(1);
      }
    });
}
