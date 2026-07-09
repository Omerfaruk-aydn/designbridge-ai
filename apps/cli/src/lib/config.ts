import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

/**
 * CLI configuration manager (§10).
 *
 * Manages two config scopes:
 *  1. Global credentials at `~/.designbridge/credentials.json`
 *     (API key / access token — set by `designbridge login`)
 *  2. Project-local config at `.designbridge/config.json`
 *     (workspaceId, projectId, figmaFileKey — set by `designbridge init`)
 */

const DESIGNDIR = '.designbridge';
const CREDENTIALS_FILE = join(homedir(), DESIGNDIR, 'credentials.json');
const CONFIG_FILE = join(process.cwd(), DESIGNDIR, 'config.json');

export interface Credentials {
  accessToken: string;
  refreshToken?: string;
  apiBaseUrl: string;
}

export interface ProjectConfig {
  workspaceId: string;
  projectId: string;
  projectName: string;
  figmaFileKey: string;
}

function ensureDir(filePath: string): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function readJSON<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as T;
  } catch {
    return null;
  }
}

function writeJSON(path: string, data: unknown): void {
  ensureDir(path);
  writeFileSync(path, JSON.stringify(data, null, 2), 'utf-8');
}

/** Read the global credentials file. */
export function readCredentials(): Credentials | null {
  return readJSON<Credentials>(CREDENTIALS_FILE);
}

/** Write the global credentials file. */
export function writeCredentials(creds: Credentials): void {
  writeJSON(CREDENTIALS_FILE, creds);
}

/** Read the project-local config file. */
export function readProjectConfig(): ProjectConfig | null {
  return readJSON<ProjectConfig>(CONFIG_FILE);
}

/** Write the project-local config file. */
export function writeProjectConfig(config: ProjectConfig): void {
  writeJSON(CONFIG_FILE, config);
}

/** Check if the user is logged in (credentials file exists). */
export function isLoggedIn(): boolean {
  return existsSync(CREDENTIALS_FILE);
}

/** Check if the current directory has a project config. */
export function hasProjectConfig(): boolean {
  return existsSync(CONFIG_FILE);
}

/** Get the full path to the local design directory. */
export function getDesignDir(): string {
  return join(process.cwd(), DESIGNDIR);
}
