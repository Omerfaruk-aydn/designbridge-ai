import type { Command } from 'commander';
import chalk from 'chalk';
import { requireAuth, requireProject } from './helpers.js';
import { listSnapshots, getLatestSnapshot } from '../lib/api-client.js';

export function registerDiffCommand(program: Command): void {
  program
    .command('diff')
    .description('İki versiyon arasındaki tasarım değişikliklerini göster')
    .option('--from <version>', 'Başlangıç versiyonu (varsayılan: son-1)')
    .option('--to <version>', 'Hedef versiyon (varsayılan: son)')
    .action(async (opts: { from?: string; to?: string }) => {
      requireAuth();
      const config = requireProject();

      try {
        const allSnapshots = await listSnapshots(config.projectId);
        const versions = allSnapshots.snapshots;

        if (versions.length < 2) {
          console.log(chalk.yellow('Karşılaştırma için en az 2 snapshot gerekli.'));
          return;
        }

        const latest = versions[0]!;
        const prev = versions[1]!;

        const to = opts.to ? parseInt(opts.to, 10) : latest.version;
        const from = opts.from ? parseInt(opts.from, 10) : prev.version;

        // For simplicity, compare latest vs previous (the API would handle arbitrary version diffs)
        if (to !== latest.version || from !== prev.version) {
          console.log(chalk.yellow(`Not: Sadece son iki versiyon karşılaştırılıyor (v${prev.version} → v${latest.version}).`));
        }

        console.log(chalk.bold(`\nDeğişiklikler (v${prev.version} → v${latest.version}):`));
        console.log(chalk.dim(`  ${prev.createdAt} → ${latest.createdAt}`));
        console.log(chalk.dim(`  Token sayısı: ${prev.tokenCount} → ${latest.tokenCount}`));
        console.log('');

        // Basic diff: compare the latest snapshot data
        const latestSnap = await getLatestSnapshot(config.projectId);
        const doc = latestSnap.designJson as {
          colors?: { name: string; hex: string }[];
          components?: { name: string }[];
        };

        console.log(chalk.green(`  ${doc.colors?.length ?? 0} renk, ${doc.components?.length ?? 0} component`));
        console.log(chalk.dim('  (Detaylı diff API\'de yakında)'));
      } catch (err) {
        console.error(chalk.red(`✘ ${err instanceof Error ? err.message : 'Hata'}`));
        process.exit(1);
      }
    });
}
