import type { Command } from 'commander';
import { input, password } from '@inquirer/prompts';
import chalk from 'chalk';
import { writeCredentials } from '../lib/config.js';

export function registerLoginCommand(program: Command): void {
  program
    .command('login')
    .description('DesignBridge hesabınıza giriş yapın')
    .option('--token <token>', 'Doğrudan access token ile giriş')
    .action(async (opts) => {
      if (opts.token) {
        writeCredentials({ accessToken: opts.token, apiBaseUrl: 'http://localhost:3001/v1' });
        console.log(chalk.green('✔ Token kaydedildi.'));
        return;
      }

      console.log(chalk.cyan('DesignBridge CLI — Giriş'));
      const email = await input({ message: 'E-posta adresiniz:' });
      const pwd = await password({ message: 'Şifreniz:' });

      const res = await fetch('http://localhost:3001/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pwd }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error(chalk.red(`✘ Giriş başarısız: ${(err as { error?: { message?: string } })?.error?.message ?? res.statusText}`));
        process.exit(1);
      }

      const data = await res.json() as { accessToken: string; refreshToken: string };
      writeCredentials({ accessToken: data.accessToken, refreshToken: data.refreshToken, apiBaseUrl: 'http://localhost:3001/v1' });
      console.log(chalk.green('✔ Giriş başarılı!'));
    });
}
