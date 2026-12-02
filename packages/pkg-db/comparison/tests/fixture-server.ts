/** Synthetic comparison databases inside one network-isolated PostgreSQL container. */

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RUN_LABEL_KEY, verifyFixtureOwnership } from './fixture-ownership';

export const FIXTURE_PASSWORD = 'fixture-secret-DO-NOT-PRINT';
export const BUSINESS_SECRET = 'sensitive-business-row-DO-NOT-EMIT';

const PROJECT_ROOT = fileURLToPath(new URL('../../../..', import.meta.url)).replace(/\/$/, '');
const PACKAGE_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const FIXTURE_BUN = '/fixture-bun';
const PORT = '55493';
const IMAGE = 'postgres:19@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e';

export interface FixtureServer {
  runTests(): { status: number | null; stdout: string; stderr: string };
  stop(): void;
}

export type DockerExec = (
  args: ReadonlyArray<string>,
  options: { encoding: 'utf8'; env: Record<string, string> },
) => { status: number | null; stdout: string };

/** Docker children receive only the values needed for the local daemon. */
export function dockerEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'HOME']) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  return env;
}

const defaultExec: DockerExec = (args, options) => spawnSync('docker', [...args], options);

export function dockerOutput(args: ReadonlyArray<string>, exec: DockerExec = defaultExec): string {
  const result = exec(args, { encoding: 'utf8', env: dockerEnv() });
  if (result.status !== 0) throw new Error(`docker ${args[0]} failed`);
  return result.stdout.trim();
}

export function dockerStatus(
  args: ReadonlyArray<string>,
  exec: DockerExec = defaultExec,
): number | null {
  return exec(args, { encoding: 'utf8', env: dockerEnv() }).status;
}

function seed(containerId: string, database: string, statements: readonly string[]): void {
  const result = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      containerId,
      'psql',
      '-h',
      '/var/run/postgresql',
      '-p',
      PORT,
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-d',
      database,
    ],
    { encoding: 'utf8', env: dockerEnv(), input: `${statements.join(';\n')};\n` },
  );
  if (result.status !== 0) throw new Error('could not seed the owned comparison fixture');
}

/** Start a new owned container; no target URL leaves its network namespace. */
export async function startFixture(): Promise<FixtureServer> {
  if (process.platform !== 'linux') throw new Error('comparison fixtures require Linux');
  if (
    dockerOutput(['context', 'show']) !== 'default' ||
    !/^unix:\/\/[^\s]+\.sock$/.test(
      dockerOutput(['context', 'inspect', 'default', '--format', '{{.Endpoints.docker.Host}}']),
    )
  ) {
    throw new Error('comparison fixtures require the local default Docker endpoint');
  }
  if (dockerStatus(['info']) !== 0) throw new Error('Docker is required for comparison fixtures');
  const bun = realpathSync(process.execPath);
  if ([PROJECT_ROOT, bun].some((path) => /[,:\r\n]/.test(path))) {
    throw new Error('comparison fixture runtime path is not supported');
  }
  const name = `odoo-comparison-${process.pid}-${randomUUID().slice(0, 8)}`;
  const runLabel = randomUUID();
  const args = [
    'run',
    '-d',
    '--name',
    name,
    '--label',
    `${RUN_LABEL_KEY}=${runLabel}`,
    '--network',
    'none',
    '--tmpfs',
    '/var/lib/postgresql',
    '--mount',
    `type=bind,source=${PROJECT_ROOT},target=${PROJECT_ROOT},readonly,bind-recursive=readonly,bind-propagation=rprivate`,
    '--mount',
    `type=bind,source=${bun},target=${FIXTURE_BUN},readonly,bind-recursive=readonly,bind-propagation=rprivate`,
    '-e',
    'POSTGRES_PASSWORD',
    IMAGE,
    'postgres',
    '-c',
    'listen_addresses=127.0.0.1',
    '-p',
    PORT,
  ];
  const created = spawnSync('docker', args, {
    encoding: 'utf8',
    env: { ...dockerEnv(), POSTGRES_PASSWORD: FIXTURE_PASSWORD },
  });
  const containerId = (created.stdout ?? '').trim();
  if (created.status !== 0 || !/^[0-9a-f]{64}$/.test(containerId)) {
    throw new Error(`comparison fixture creation unverified; name ${name}, run label ${runLabel}`);
  }
  const verify = (): void => {
    const inspected = dockerOutput([
      'inspect',
      containerId,
      '--format',
      `{{.Id}}|{{index .Config.Labels "${RUN_LABEL_KEY}"}}`,
    ]);
    verifyFixtureOwnership(containerId, runLabel, inspected);
    if (
      dockerOutput(['inspect', containerId, '--format', '{{.HostConfig.NetworkMode}}']) !== 'none'
    ) {
      throw new Error('comparison fixture network is not isolated');
    }
    const mounts: Array<{
      Type: string;
      Source: string;
      Destination: string;
      RW: boolean;
      Propagation: string;
    }> = JSON.parse(dockerOutput(['inspect', containerId, '--format', '{{json .Mounts}}']));
    if (!Array.isArray(mounts)) throw new Error('comparison fixture runtime mounts are invalid');
    for (const [source, destination] of [
      [PROJECT_ROOT, PROJECT_ROOT],
      [bun, FIXTURE_BUN],
    ]) {
      const found = mounts.filter((mount) => mount.Destination === destination);
      if (
        found.length !== 1 ||
        found[0]?.Type !== 'bind' ||
        found[0]?.Source !== source ||
        found[0]?.RW !== false ||
        found[0]?.Propagation !== 'rprivate'
      ) {
        throw new Error('comparison fixture runtime mount changed');
      }
    }
  };
  const stop = (): void => {
    try {
      verify();
      dockerOutput(['rm', '-f', containerId]);
    } catch (error) {
      throw new Error(
        `comparison fixture cleanup failed; container ${containerId}, run label ${runLabel}`,
        {
          cause: error,
        },
      );
    }
  };
  try {
    verify();
  } catch (error) {
    throw new Error(
      `comparison fixture ownership unverified; container ${containerId}, run label ${runLabel}`,
      {
        cause: error,
      },
    );
  }
  try {
    let ready = false;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const processName = dockerOutput(['exec', containerId, 'cat', '/proc/1/comm']);
      if (
        processName === 'postgres' &&
        dockerStatus([
          'exec',
          containerId,
          'pg_isready',
          '-h',
          '/var/run/postgresql',
          '-p',
          PORT,
          '-U',
          'postgres',
        ]) === 0
      ) {
        ready = true;
        break;
      }
      Bun.sleepSync(250);
    }
    if (!ready) throw new Error('comparison fixture readiness failed');
    verify();
    for (const database of ['odoo_reference_fixture', 'rewrite_fixture']) {
      dockerOutput([
        'exec',
        containerId,
        'createdb',
        '-h',
        '/var/run/postgresql',
        '-p',
        PORT,
        '-U',
        'postgres',
        database,
      ]);
    }
    seed(containerId, 'odoo_reference_fixture', [
      'CREATE TABLE res_partner (id serial PRIMARY KEY, name text NOT NULL, secret_note text)',
      `INSERT INTO res_partner (name, secret_note) VALUES ('public-partner-name', '${BUSINESS_SECRET}')`,
      'CREATE TABLE res_unmapped_source (id serial PRIMARY KEY, note text)',
      'CREATE SCHEMA archive',
      'CREATE TABLE archive.res_partner (id serial PRIMARY KEY, legacy_only text)',
      `INSERT INTO archive.res_partner (legacy_only) VALUES ('${BUSINESS_SECRET}')`,
    ]);
    seed(containerId, 'rewrite_fixture', [
      'CREATE TABLE "Partner" (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, tax_identifier text)',
      'CREATE TABLE "MysteryThing" (id bigint PRIMARY KEY, note text)',
      'CREATE SCHEMA archive',
      'CREATE TABLE archive."Partner" (id bigint PRIMARY KEY, note text)',
    ]);
    return {
      runTests() {
        verify();
        const result = spawnSync(
          'docker',
          [
            'exec',
            '-w',
            PACKAGE_ROOT,
            containerId,
            FIXTURE_BUN,
            'test',
            '--no-env-file',
            '--check',
            './comparison/tests/fixture-cases.integration.ts',
          ],
          { encoding: 'utf8', env: dockerEnv() },
        );
        return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
      },
      stop,
    };
  } catch (error) {
    try {
      stop();
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'comparison fixture setup and cleanup failed',
        {
          cause: cleanupError,
        },
      );
    }
    throw error;
  }
}
