import type { Command } from 'commander';
import chalk from 'chalk';
import { requireAuth, requireProject } from './helpers.js';
import { getProject, listSnapshots } from '../lib/api-client.js';

export function registerStatusCommand(program: Command): void {
  program
    .command('status')
    .description('Proje ve son senkron durumunu göster')
    .action(async () => {
      requireAuth();
      const config = requireProject();

      try {
        const project = await getProject(config.projectId);
        const snapshots = await listSnapshots(config.projectId);

        console.log(chalk.bold(`Proje: ${project.name}`));
        console.log(chalk.dim(`Figma: ${project.figmaFileKey}`));
        console.log(chalk.dim(`Son senkron: ${project.lastSyncedAt ?? 'Henüz senkronize edilmemiş'}`));

        if (snapshots.snapshots.length > 0) {
          const last = snapshots.snapshots[0]!;
          console.log(chalk.green(`Son versiyon: v${last.version} (${last.tokenCount} token)`));
        }

        const total = snapshots.snapshots.length;
        console.log(chalk.dim(`Toplam ${total} snapshot`));
      } catch (err) {
        console.error(chalk.red(`✘ ${err instanceof Error ? err.message : 'Hata'}`));
        process.exit(1);
      }
    });
}
