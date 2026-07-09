import { readCredentials, readProjectConfig, isLoggedIn } from '../lib/config.js';
import type { Credentials, ProjectConfig } from '../lib/config.js';

export { writeCredentials, writeProjectConfig, hasProjectConfig, getDesignDir } from '../lib/config.js';
export type { Credentials, ProjectConfig };

export function requireAuth(): Credentials {
  const creds = readCredentials();
  if (!creds) {
    console.error('✘ Kimlik doğrulama gerekli. `designbridge login` ile giriş yapın.');
    process.exit(2);
  }
  return creds;
}

export function requireProject(): ProjectConfig {
  const config = readProjectConfig();
  if (!config) {
    console.error('✘ Proje yapılandırılmamış. `designbridge init` çalıştırın.');
    process.exit(1);
  }
  return config;
}

export function checkLoggedIn(): boolean {
  if (!isLoggedIn()) {
    console.error('✘ Giriş yapılmamış. `designbridge login` ile giriş yapın.');
    process.exit(2);
  }
  return true;
}

