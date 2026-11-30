/** Disposable PostgreSQL fixture with verified ownership. Never reuses a container. */

import { SQL } from 'bun';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { parseTargets } from '../../src/comparison';
import { RUN_LABEL_KEY, verifyFixtureOwnership } from './fixture-ownership';

export const FIXTURE_PASSWORD = 'fixture-secret-DO-NOT-PRINT';
export const BUSINESS_SECRET = 'sensitive-business-row-DO-NOT-EMIT';

export interface FixtureServer {
  readonly referenceUrl: string;
  readonly rewriteUrl: string;
  stop(): void;
}

export type DockerExec = (
  args: ReadonlyArray<string>,
  options: { encoding: 'utf8'; env: Record<string, string> },
) => { status: number | null; stdout: string };

/** Every docker child gets this allowlist; unrelated tokens are never inherited. */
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

async function seed(
  target: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  },
  statements: ReadonlyArray<string>,
): Promise<void> {
  const client = new SQL({
    hostname: target.host,
    port: target.port,
    database: target.database,
    username: target.user,
    password: target.password,
  });
  await client.unsafe(statements.join('; '));
  await client.close();
}

export async function startFixture(): Promise<FixtureServer> {
  if (dockerStatus(['info']) !== 0) {
    throw new Error('Docker is required for comparison fixtures');
  }
  const name = `odoo-comparison-${process.pid}-${randomUUID().slice(0, 8)}`;
  const runLabel = randomUUID();
  const created = dockerOutput([
    'run',
    '-d',
    '--rm',
    '--name',
    name,
    '--label',
    `${RUN_LABEL_KEY}=${runLabel}`,
    '-e',
    `POSTGRES_PASSWORD=${FIXTURE_PASSWORD}`,
    '-p',
    '127.0.0.1::5432',
    'postgres:19',
  ]);
  const containerId = created.trim();
  if (!/^[0-9a-f]{64}$/.test(containerId)) throw new Error('fixture id was not captured');
  const stop = (): void => {
    const inspected = dockerOutput([
      'inspect',
      containerId,
      '--format',
      `{{.Id}}|{{index .Config.Labels "${RUN_LABEL_KEY}"}}`,
    ]);
    verifyFixtureOwnership(containerId, runLabel, inspected);
    dockerOutput(['rm', '-f', containerId]);
  };

  try {
    let ready = false;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (dockerStatus(['exec', containerId, 'pg_isready', '-U', 'postgres']) === 0) {
        ready = true;
        break;
      }
      Bun.sleepSync(250);
    }
    if (!ready) throw new Error('fixture readiness failure before seeding');

    const mapping = dockerOutput(['port', containerId, '5432/tcp']).split('\n')[0] ?? '';
    const port = Number(mapping.split(':').at(-1));
    if (!Number.isInteger(port) || port < 1) throw new Error('fixture port unavailable');

    const admin = new SQL({
      hostname: '127.0.0.1',
      port,
      username: 'postgres',
      password: FIXTURE_PASSWORD,
      database: 'postgres',
    });
    await admin.unsafe('CREATE DATABASE odoo_reference_fixture');
    await admin.unsafe('CREATE DATABASE rewrite_fixture');
    await admin.close();

    const referenceUrl = `postgresql://postgres:${FIXTURE_PASSWORD}@127.0.0.1:${port}/odoo_reference_fixture`;
    const rewriteUrl = `postgresql://postgres:${FIXTURE_PASSWORD}@127.0.0.1:${port}/rewrite_fixture`;
    const targets = parseTargets({
      reference: referenceUrl,
      rewrite: rewriteUrl,
    });
    await Promise.all([
      seed(targets.reference, [
        'CREATE TABLE res_partner (id serial PRIMARY KEY, name text NOT NULL, secret_note text)',
        `INSERT INTO res_partner (name, secret_note) VALUES ('public-partner-name', '${BUSINESS_SECRET}')`,
        'CREATE TABLE res_unmapped_source (id serial PRIMARY KEY, note text)',
        'CREATE SCHEMA archive',
        'CREATE TABLE archive.res_partner (id serial PRIMARY KEY, legacy_only text)',
        `INSERT INTO archive.res_partner (legacy_only) VALUES ('${BUSINESS_SECRET}')`,
      ]),
      seed(targets.rewrite, [
        'CREATE TABLE "Partner" (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, tax_identifier text)',
        'CREATE TABLE "MysteryThing" (id bigint PRIMARY KEY, note text)',
        'CREATE SCHEMA archive',
        'CREATE TABLE archive."Partner" (id bigint PRIMARY KEY, note text)',
      ]),
    ]);
    return { referenceUrl, rewriteUrl, stop };
  } catch (error) {
    try {
      stop();
    } catch {
      // Keep the original setup failure; ownership verification already refused a bad id.
    }
    throw error;
  }
}
