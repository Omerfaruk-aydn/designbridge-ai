#!/usr/bin/env node
import { Command } from 'commander';
import { registerLoginCommand } from './commands/login.js';
import { registerInitCommand } from './commands/init.js';
import { registerSyncCommand } from './commands/sync.js';
import { registerStatusCommand } from './commands/status.js';
import { registerGetCommand } from './commands/get.js';
import { registerDiffCommand } from './commands/diff.js';
import { registerRulesCommand } from './commands/rules.js';
import { CliError } from './lib/errors.js';

const program = new Command();

program
  .name('designbridge')
  .description('AI-okur tasarım dokümanı altyapısı — Figma\'dan agent-ready token\'lara.')
  .version('0.1.0')
  .option('--json', 'Çıktıyı JSON formatında ver')
  .option('-q, --quiet', 'Sadece hata/sonuç çıktısı')
  // Prevent commander from calling process.exit() on its own —
  // we always set process.exitCode so the caller / bin wrapper
  // retains control over the final exit code.
  .exitOverride();

registerLoginCommand(program);
registerInitCommand(program);
registerSyncCommand(program);
registerStatusCommand(program);
registerGetCommand(program);
registerDiffCommand(program);
registerRulesCommand(program);

/**
 * Parse argv and set the appropriate process exit code.
 *
 * Exit codes follow the convention documented in lib/errors.ts:
 *   0 — success
 *   1 — general / unknown error
 *   2 — auth required
 *   3 — Figma API error
 *   4 — rate limit
 *   5 — network error
 */
export async function run(): Promise<void> {
  try {
    await program.parseAsync(process.argv);
  } catch (err: unknown) {
    // Commander's CommandoError (thrown by .exitOverride()) carries
    // the exit code that it *would* have used internally.
    if (
      err !== null &&
      typeof err === 'object' &&
      'code' in err &&
      typeof (err as { code: unknown }).code === 'string'
    ) {
      // Commander error codes like 'commander.help' / 'commander.version'
      // are informational and should exit 0.
      const commanderCode = (err as { code: string }).code;
      if (commanderCode === 'commander.help' || commanderCode === 'commander.version') {
        process.exitCode = 0;
        return;
      }
      // Other commander errors (e.g. 'commander.unknownOption') map to exit 1.
      process.exitCode = 1;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg) console.error(`✘ ${msg}`);
      return;
    }

    // A CliError (or subclass) was thrown — use its typed exit code.
    if (err instanceof CliError) {
      process.exitCode = err.exitCode;
      console.error(`✘ ${err.message}`);
      return;
    }

    // Fallback: generic error → exit 1.
    process.exitCode = 1;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`✘ ${message}`);
  }
}

