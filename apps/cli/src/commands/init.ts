import type { Command } from 'commander';
import { input, select } from '@inquirer/prompts';
import chalk from 'chalk';
import { requireAuth, writeProjectConfig } from './helpers.js';
import { listWorkspaces, createProject } from '../lib/api-client.js';

export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Mevcut dizini bir DesignBridge projesi olarak başlat')
    .option('-w, --workspace <slug>', 'Workspace slug')
    .action(async (opts) => {
      requireAuth();

      const workspaces = await listWorkspaces();
      const choices = workspaces.workspaces?.map((w) => ({
        name: w.name, value: w.id, description: w.slug,
      })) ?? [];

      if (choices.length === 0) {
        console.error(chalk.red('✘ Henüz bir workspace\'iniz yok.'));
        process.exit(1);
      }

      let workspaceId: string;
      if (opts.workspace) {
        const found = workspaces.workspaces?.find((w) => w.slug === opts.workspace);
        if (!found) { console.error(chalk.red(`✘ "${opts.workspace}" slug\'lı workspace bulunamadı.`)); process.exit(1); }
        workspaceId = found.id;
      } else {
        workspaceId = await select({ message: 'Hangi workspace ile çalışmak istiyorsunuz?', choices });
      }

      // Prompt for Figma URL
      const figmaUrl = await input({ message: 'Figma dosya linkini yapıştırın:' });
      const projectName = await input({ message: 'Proje adı:' });

      // Create project via API
      const project = await createProject(workspaceId, projectName, figmaUrl);

      writeProjectConfig({
        workspaceId,
        projectId: project.id,
        projectName,
        figmaFileKey: project.figmaFileKey,
      });

      console.log(chalk.green(`✔ Proje oluşturuldu: "${projectName}" (project_id: ${project.id})`));
      console.log(chalk.green('✔ .designbridge/config.json oluşturuldu.'));
      console.log(chalk.cyan('Sonraki adım: `designbridge sync` komutunu çalıştırın.'));
    });
}
