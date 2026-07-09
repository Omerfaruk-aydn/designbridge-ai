import type { Command } from 'commander';
import chalk from 'chalk';
import { requireAuth, requireProject } from './helpers.js';
import { getLatestSnapshot } from '../lib/api-client.js';

export function registerGetCommand(program: Command): void {
  program
    .command('get <resource>')
    .description('Tasarım token\'larını sorgula: colors, typography, spacing, components')
    .option('--category <cat>', 'Renk kategorisi filtresi')
    .action(async (resource: string, opts: { json?: boolean; category?: string }) => {
      requireAuth();
      const config = requireProject();

      try {
        const snap = await getLatestSnapshot(config.projectId);
        const doc = snap.designJson as {
          colors?: { name: string; hex: string; usageCount: number; category: string }[];
          typography?: { scale: { name: string; fontFamily: string; fontSize: number; fontWeight: number; lineHeight: number }[] };
          spacing?: { scale: number[]; inconsistencies: { value: number; occurrences: number; suggestion: string }[] };
          components?: { name: string; variants: object[]; estimatedProps: string[] }[];
        };

        if (opts.json) { console.log(JSON.stringify(doc, null, 2)); return; }

        switch (resource) {
          case 'colors': {
            let colors = doc.colors ?? [];
            if (opts.category) colors = colors.filter((c) => c.category === opts.category);
            console.log(chalk.bold('\nRenk Token\'ları:'));
            for (const c of colors) {
              const hexBlock = chalk.bgHex(c.hex)(`  ${c.hex}  `);
              console.log(`  ${hexBlock}  ${chalk.bold(c.name)}  (${c.usageCount} kullanım, ${c.category})`);
            }
            break;
          }
          case 'typography': {
            const scale = doc.typography?.scale ?? [];
            console.log(chalk.bold('\nTipografi Ölçeği:'));
            for (const t of scale) {
              console.log(`  ${chalk.bold(t.name)}: ${t.fontFamily} ${t.fontSize}px/${t.lineHeight}px @${t.fontWeight}`);
            }
            break;
          }
          case 'spacing': {
            const sp = doc.spacing;
            console.log(chalk.bold(`\nSpacing Ölçeği: ${(sp?.scale ?? []).join(', ')} px`));
            if (sp?.inconsistencies?.length) {
              console.log(chalk.yellow('\nUyumsuzluklar:'));
              for (const i of sp.inconsistencies) {
                console.log(`  ${i.value}px (${i.occurrences}x) → ${i.suggestion}`);
              }
            }
            break;
          }
          case 'components': {
            const comps = doc.components ?? [];
            console.log(chalk.bold(`\nComponent'ler (${comps.length}):`));
            for (const c of comps) {
              console.log(`  ${chalk.bold(c.name)}  [${c.estimatedProps.join(', ')}]`);
            }
            break;
          }
          default:
            console.error(chalk.red(`✘ Bilinmeyen kaynak: ${resource}. colors/typography/spacing/components kullanın.`));
            process.exit(1);
        }
      } catch (err) {
        console.error(chalk.red(`✘ ${err instanceof Error ? err.message : 'Hata'}`));
        process.exit(1);
      }
    });
}
