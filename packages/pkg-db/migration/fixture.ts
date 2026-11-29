/** Owned disposable PostgreSQL fixture with a non-forgeable grant. */

import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { verifyOwnedEndpoint } from './ownership';
import {
  RUN_LABEL_KEY,
  assertLocalDockerDaemon,
  assertFullId,
  docker,
  dockerEnv,
  dockerOk,
  dockerWithEnv,
  inspectOwnership,
  parsePort,
  runPrisma,
} from './fixture-docker';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const FIXTURE_PASSWORD = 'fixture-secret-DO-NOT-PRINT';
const DATABASE_NAME = 'odoo_migration_fixture';
export const FIXTURE_SESSION_OPTIONS = '-c search_path=public -c default_transaction_read_only=off';
const DATABASE_LABEL_KEY = 'odoo.migration.database';
const NONCE_LABEL_KEY = 'odoo.migration.nonce';
// Digest of the locally available postgres:19 image, pinned for reproducibility.
const FIXTURE_IMAGE =
  'postgres:19@sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e';

/** Module-private: a caller cannot construct a registered grant. */
const grants = new WeakMap<object, FixtureDetails>();

export interface FixtureDetails {
  readonly containerId: string;
  readonly runLabel: string;
  readonly nonce: string;
  readonly database: string;
  readonly host: string;
  readonly port: number;
  readonly client: PrismaClient;
}

/** Opaque registered object; the two public facts are not ownership proof. */
export interface FixtureGrant {
  readonly database: string;
  readonly runLabel: string;
}

export function fixtureCleanupFailure(
  setupError: unknown,
  cleanupError: unknown,
  containerId: string,
  runLabel: string,
): AggregateError {
  return new AggregateError(
    [setupError, cleanupError],
    `fixture setup and cleanup failed; container ${containerId}, run label ${runLabel}; verify ownership before cleanup`,
  );
}

function makeClient(details: {
  database: string;
  host: string;
  port: number;
  password: string;
}): PrismaClient {
  const connectionString = `postgresql://postgres:${details.password}@${details.host}:${details.port}/${details.database}`;
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      options: FIXTURE_SESSION_OPTIONS,
      ssl: false,
      sslnegotiation: 'postgres',
      client_encoding: 'UTF8',
      max: 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    }),
  });
}

function issue(details: FixtureDetails): FixtureGrant {
  const grant = Object.freeze({
    database: details.database,
    runLabel: details.runLabel,
  });
  grants.set(grant, details);
  return grant;
}

function detailsFor(grant: FixtureGrant): FixtureDetails {
  const details = grants.get(grant);
  if (!details) throw new MigrationOwnershipError('unknown fixture grant');
  return details;
}

function applyMigrations(database: string, host: string, port: number, password: string): void {
  const result = runPrisma(
    ['migrate', 'deploy'],
    {
      ...dockerEnv(),
      DATABASE_URL: `postgresql://postgres:${password}@${host}:${port}/${database}`,
      // Deploy replays migrations; no shadow database is needed.
      SHADOW_DATABASE_URL: 'postgresql://stub:stub@127.0.0.1:1/stub_shadow',
    },
    PACKAGE_ROOT,
  );
  if (result.status !== 0) {
    throw new MigrationPreflightError('could not apply migrations to the owned fixture');
  }
}

export function fixtureAdmin(host: string, port: number, password: string): SQL {
  return new SQL({
    url: `postgresql://postgres:${password}@${host}:${port}/postgres`,
    hostname: host,
    port,
    username: 'postgres',
    password,
    database: 'postgres',
    tls: false,
    channelBinding: 'disable',
    connection: { options: FIXTURE_SESSION_OPTIONS, client_encoding: 'UTF8' },
  });
}

function createDatabase(
  database: string,
  host: string,
  port: number,
  password: string,
): Promise<void> {
  const admin = fixtureAdmin(host, port, password);
  return admin.unsafe(`CREATE DATABASE ${database}`).finally(() => admin.close());
}

async function ensureReady(containerId: string): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (dockerOk(['exec', containerId, 'pg_isready', '-U', 'postgres'])) return;
    Bun.sleepSync(250);
  }
  throw new MigrationPreflightError('owned fixture did not become ready');
}

async function createFixture(migrate: boolean): Promise<FixtureGrant> {
  if (process.env.PGREPLICATION) {
    throw new MigrationPreflightError('unsupported PostgreSQL fixture environment');
  }
  assertLocalDockerDaemon();
  if (!dockerOk(['info'])) throw new MigrationPreflightError('Docker is required for fixtures');
  const name = `odoo-migration-${process.pid}-${randomUUID().slice(0, 8)}`;
  const runLabel = randomUUID();
  const nonce = randomUUID();
  const containerId = dockerWithEnv(
    [
      'run',
      '-d',
      '--name',
      name,
      '--label',
      `${RUN_LABEL_KEY}=${runLabel}`,
      '--label',
      `${DATABASE_LABEL_KEY}=${DATABASE_NAME}`,
      '--label',
      `${NONCE_LABEL_KEY}=${nonce}`,
      '--tmpfs',
      '/var/lib/postgresql',
      '-e',
      'POSTGRES_PASSWORD',
      '-p',
      '127.0.0.1::5432',
      FIXTURE_IMAGE,
    ],
    { POSTGRES_PASSWORD: FIXTURE_PASSWORD },
  );
  assertFullId(containerId);
  // Bootstrap proof: the full id and run label returned by `docker run` must
  // match a live inspection of the new container before any database write or
  // migration deploy. On mismatch we leave the container untouched; cleanup
  // is only allowed when ownership is proved again below.
  try {
    inspectOwnership(containerId, runLabel);
  } catch (error) {
    const reason =
      error instanceof MigrationOwnershipError && error.message === 'fixture ownership mismatch'
        ? 'fixture ownership mismatch'
        : 'docker failed during fixture ownership verification';
    throw new MigrationOwnershipError(
      `${reason}; container ${containerId}, run label ${runLabel} left untouched`,
      { cause: error },
    );
  }
  try {
    await ensureReady(containerId);
    // The local target association comes from the inspected container itself:
    // a loopback-only, non-reserved binding, resolved before the first write.
    const port = parsePort(docker(['port', containerId, '5432/tcp']));
    const database = DATABASE_NAME;
    await createDatabase(database, '127.0.0.1', port, FIXTURE_PASSWORD);
    if (migrate) applyMigrations(database, '127.0.0.1', port, FIXTURE_PASSWORD);
    const client = makeClient({
      database,
      host: '127.0.0.1',
      port,
      password: FIXTURE_PASSWORD,
    });
    return issue({
      containerId,
      runLabel,
      nonce,
      database,
      host: '127.0.0.1',
      port,
      client,
    });
  } catch (error) {
    try {
      inspectOwnership(containerId, runLabel);
      docker(['rm', '-f', containerId]);
    } catch (cleanupError) {
      throw fixtureCleanupFailure(error, cleanupError, containerId, runLabel);
    }
    throw error;
  }
}

/** Create a uniquely named and labeled PG19 fixture. Never reuses a container. */
export async function createMigrationFixture(): Promise<FixtureGrant> {
  return createFixture(true);
}

/** Internal bootstrap for the fixed legacy-upgrade fixture. */
export async function createEmptyMigrationFixture(): Promise<FixtureGrant> {
  return createFixture(false);
}

/**
 * Re-issue a grant only to the holder of the original registered grant.
 * There is no cross-process handoff: if the creator's grant is gone, resume
 * is refused. This is deliberately fail-closed.
 */
export async function renewMigrationGrant(grant: FixtureGrant): Promise<FixtureGrant> {
  const details = detailsFor(grant);
  await verifyOwnedEndpoint(details);
  return issue({ ...details, client: details.client });
}

/** Internal details accessor; never re-exported through a public entrypoint. */
export function getOwnedDetails(grant: FixtureGrant): FixtureDetails {
  return detailsFor(grant);
}

/** Internal to pkg-db; never re-exported through a public entrypoint. */
export function getOwnedClient(grant: FixtureGrant): PrismaClient {
  return detailsFor(grant).client;
}

/** Internal endpoint facts for named catalog operations only. */
export function getOwnedEndpoint(grant: FixtureGrant): {
  host: string;
  port: number;
  database: string;
  password: string;
} {
  const details = detailsFor(grant);
  return {
    host: details.host,
    port: details.port,
    database: details.database,
    password: FIXTURE_PASSWORD,
  };
}

/** Remove only the container this grant created, after fresh ownership proof. */
export async function stopMigrationFixture(grant: FixtureGrant): Promise<void> {
  const details = detailsFor(grant);
  await details.client.$disconnect();
  inspectOwnership(details.containerId, details.runLabel);
  docker(['rm', '-f', details.containerId]);
  grants.delete(grant);
}
