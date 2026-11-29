/** Minimal-environment Docker helpers for owned disposable fixtures. */

import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MigrationOwnershipError } from './errors';

export const RUN_LABEL_KEY = 'odoo.migration.run';
export const PROJECT_ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\/$/, '');
export const FIXTURE_BUN = '/fixture-bun';

export function prismaMounts(): string[] {
  const bun = realpathSync(process.execPath);
  if ([PROJECT_ROOT, bun].some((path) => /[,:\r\n]/.test(path))) {
    throw new MigrationOwnershipError('fixture runtime path is not supported');
  }
  return [
    '--mount',
    `type=bind,source=${PROJECT_ROOT},target=${PROJECT_ROOT},readonly,bind-recursive=readonly,bind-propagation=rprivate`,
    '--mount',
    `type=bind,source=${bun},target=${FIXTURE_BUN},readonly,bind-recursive=readonly,bind-propagation=rprivate`,
  ];
}

export function verifyRuntimeMounts(containerId: string): void {
  const mounts: Array<{
    Type: string;
    Source: string;
    Destination: string;
    RW: boolean;
    Propagation: string;
  }> = JSON.parse(docker(['inspect', containerId, '--format', '{{json .Mounts}}']));
  if (!Array.isArray(mounts))
    throw new MigrationOwnershipError('fixture runtime mounts are invalid');
  for (const [source, destination] of [
    [PROJECT_ROOT, PROJECT_ROOT],
    [realpathSync(process.execPath), FIXTURE_BUN],
  ]) {
    const found = mounts.filter((mount) => mount.Destination === destination);
    if (
      found.length !== 1 ||
      found[0]?.Type !== 'bind' ||
      found[0]?.Source !== source ||
      found[0]?.RW !== false ||
      found[0]?.Propagation !== 'rprivate'
    ) {
      throw new MigrationOwnershipError('fixture runtime mount changed');
    }
  }
}

export function dockerEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'HOME']) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  return env;
}

export type CommandResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

export function run(
  command: string,
  args: ReadonlyArray<string>,
  env: Record<string, string>,
  cwd?: string,
): CommandResult {
  const result = spawnSync(command, [...args], { encoding: 'utf8', env, cwd });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

export function runPrisma(
  containerId: string,
  args: ReadonlyArray<string>,
  env: Record<string, string>,
  cwd: string,
): CommandResult {
  const cli = fileURLToPath(import.meta.resolve('prisma/build/index.js'));
  if (!cli.startsWith(`${PROJECT_ROOT}${sep}`) || !cwd.startsWith(`${PROJECT_ROOT}${sep}`)) {
    throw new MigrationOwnershipError('fixture Prisma runtime is outside the mounted project');
  }
  const keys = ['DATABASE_URL', 'SHADOW_DATABASE_URL', 'LEGACY_MIGRATIONS_DIR'];
  const variables = keys.filter((key) => env[key] !== undefined).flatMap((key) => ['-e', key]);
  return run(
    'docker',
    ['exec', ...variables, '-w', cwd, containerId, FIXTURE_BUN, '--no-env-file', cli, ...args],
    env,
  );
}

/** Keep failures actionable without echoing URLs, credentials, or row data. */
function failure(command: string, stderr: string): Error {
  const clean = stderr
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"']+/gi, '[redacted-url]')
    .replace(/POSTGRES_PASSWORD=\S+/gi, 'POSTGRES_PASSWORD=[redacted]')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !/secret|password|credential/i.test(line))
    .slice(0, 2)
    .join('; ');
  return new MigrationOwnershipError(
    `${command} failed${clean ? ` (${clean.slice(0, 200)})` : ''}`,
  );
}

export function docker(args: ReadonlyArray<string>): string {
  const result = run('docker', [...args], dockerEnv());
  if (result.status !== 0) throw failure('docker', result.stderr ?? '');
  return result.stdout.trim();
}

/** Docker children receive named values through the environment, not argv. */
export function dockerWithEnv(args: ReadonlyArray<string>, extra: Record<string, string>): string {
  const result = run('docker', [...args], { ...dockerEnv(), ...extra });
  if (result.status !== 0) throw failure('docker', result.stderr ?? '');
  return result.stdout.trim();
}

/** Fail closed unless Docker targets the local unix socket, never a remote context. */
export function assertLocalDockerDaemon(): void {
  const context = docker(['context', 'show']);
  if (context !== 'default') {
    throw new MigrationOwnershipError('the active Docker context is not local');
  }
  const endpoint = docker([
    'context',
    'inspect',
    'default',
    '--format',
    '{{.Endpoints.docker.Host}}',
  ]);
  if (!/^unix:\/\/[^\s]+\.sock$/.test(endpoint)) {
    throw new MigrationOwnershipError('the Docker endpoint is not a local unix socket');
  }
}

export function dockerOk(args: ReadonlyArray<string>): boolean {
  return run('docker', [...args], dockerEnv()).status === 0;
}

export function assertFullId(id: string): void {
  if (!/^[0-9a-f]{64}$/.test(id)) {
    throw new MigrationOwnershipError('fixture id is not a full container id');
  }
}

export function assertRunLabel(label: string): void {
  if (!/^[0-9a-f-]{36}$/.test(label)) {
    throw new MigrationOwnershipError('fixture run label is malformed');
  }
}

export function inspectOwnership(containerId: string, runLabel: string): void {
  assertFullId(containerId);
  assertRunLabel(runLabel);
  const format = `{{.Id}}|{{index .Config.Labels "${RUN_LABEL_KEY}"}}`;
  const inspected = docker(['inspect', containerId, '--format', format]);
  if (inspected !== `${containerId}|${runLabel}`) {
    throw new MigrationOwnershipError('fixture ownership mismatch');
  }
}
