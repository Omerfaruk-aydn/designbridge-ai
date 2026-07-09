import type { Command } from 'commander';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import chalk from 'chalk';
import { requireAuth, requireProject, getDesignDir } from './helpers.js';
import { triggerSync, getSyncJob, getLatestSnapshot } from '../lib/api-client.js';

export function registerSyncCommand(program: Command): void {
  program
    .command('sync')
    .description('Figma dosyasını senkronize et ve design.json/DESIGN.md üret')
    .option('--force', 'Değişiklik olmasa bile yeniden senkronize et')
    .action(async () => {
      requireAuth();
      const config = requireProject();

      console.log(chalk.cyan('⠋ Senkronizasyon başlatılıyor...'));
      try {
        const { jobId } = await triggerSync(config.projectId);

        // Poll until completed (max 2 mins)
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const job = await getSyncJob(jobId);

          if (job.status === 'COMPLETED') {
            const snap = await getLatestSnapshot(config.projectId);
            const dir = getDesignDir();
            mkdirSync(dir, { recursive: true });
            writeFileSync(join(dir, 'design.json'), JSON.stringify(snap.designJson, null, 2));
            writeFileSync(join(dir, 'DESIGN.md'), snap.designMd);

            console.log(chalk.green(`✔ Senkron tamamlandı! (v${snap.version})`));
            console.log(chalk.dim(`  → .designbridge/design.json (~${snap.tokenCount} token)`));
            console.log(chalk.dim('  → .designbridge/DESIGN.md'));
            return;
          }
          if (job.status === 'FAILED') {
            console.error(chalk.red(`✘ ${job.errorMessage ?? 'Senkron başarısız'}`));
            process.exit(3);
          }
        }
        console.error(chalk.red('✘ Zaman aşımı'));
        process.exit(1);
      } catch (err) {
        console.error(chalk.red(`✘ ${err instanceof Error ? err.message : 'Hata'}`));
        process.exit(3);
      }
    });
}

