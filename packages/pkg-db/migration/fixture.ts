/** Owned disposable PostgreSQL fixture with a non-forgeable grant. */

import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { applyMigrations, createFixtureDatabase } from './fixture-deploy';
import { verifyOwnedEndpoint } from './ownership';
import { createFixtureSocket, removeFixtureSocket, verifySocket } from './socket';
import type { FixtureSocket } from './socket';
import {
  RUN_LABEL_KEY,
  assertLocalDockerDaemon,
  assertFullId,
  docker,
  dockerOk,
  dockerWithEnv,
  inspectOwnership,
  prismaMounts,
} from './fixture-docker';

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
  readonly password: string;
  readonly socket: FixtureSocket;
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
  directory: string,
): AggregateError {
  return new AggregateError(
    [setupError, cleanupError],
    `fixture setup and cleanup failed; container ${containerId}, run label ${runLabel}, directory ${directory}; verify ownership before cleanup`,
    { cause: cleanupError },
  );
}

function makeClient(details: {
  database: string;
  host: string;
  port: number;
  password: string;
}): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({
      host: details.host,
      port: details.port,
      database: details.database,
      user: 'postgres',
      password: details.password,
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

async function ensureReady(containerId: string): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const processName = docker(['exec', containerId, 'cat', '/proc/1/comm']);
    if (
      processName === 'postgres' &&
      dockerOk(['exec', containerId, 'pg_isready', '-h', '/fixture/socket', '-U', 'postgres'])
    ) {
      return;
    }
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
  const password = randomBytes(32).toString('hex');
  const socket = createFixtureSocket();
  let mounts: string[];
  try {
    mounts = prismaMounts();
  } catch (error) {
    try {
      removeFixtureSocket(socket);
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        `fixture setup and cleanup failed; directory ${socket.root}`,
        { cause: cleanupError },
      );
    }
    throw error;
  }
  let containerId: string;
  try {
    containerId = dockerWithEnv(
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
        '--network',
        'none',
        '--mount',
        `type=bind,source=${socket.shared},target=/fixture`,
        ...mounts,
        '-e',
        'POSTGRES_PASSWORD',
        FIXTURE_IMAGE,
        'postgres',
        '-c',
        'listen_addresses=',
        '-c',
        'unix_socket_directories=/fixture/socket,/var/run/postgresql',
      ],
      { POSTGRES_PASSWORD: password },
    );
    assertFullId(containerId);
  } catch (error) {
    throw new MigrationOwnershipError(
      `fixture creation could not be verified; container name ${name}, run label ${runLabel}, directory ${socket.root}; verify ownership before cleanup`,
      { cause: error },
    );
  }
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
      `${reason}; container ${containerId}, run label ${runLabel}, directory ${socket.root} left untouched`,
      { cause: error },
    );
  }
  let client: PrismaClient | undefined;
  try {
    verifySocket(socket, containerId);
    await ensureReady(containerId);
    const database = DATABASE_NAME;
    inspectOwnership(containerId, runLabel);
    verifySocket(socket, containerId);
    createFixtureDatabase(containerId, database);
    if (migrate) applyMigrations(containerId, database, password);
    client = makeClient({
      database,
      host: socket.host,
      port: 5432,
      password,
    });
    const details = {
      containerId,
      runLabel,
      nonce,
      database,
      host: socket.host,
      port: 5432,
      password,
      socket,
      client,
    };
    await verifyOwnedEndpoint(details);
    return issue(details);
  } catch (error) {
    try {
      if (client) await client.$disconnect();
      inspectOwnership(containerId, runLabel);
      docker(['rm', '-f', containerId]);
      removeFixtureSocket(socket);
    } catch (cleanupError) {
      throw fixtureCleanupFailure(error, cleanupError, containerId, runLabel, socket.root);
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

export function getOwnedDetails(grant: FixtureGrant): FixtureDetails {
  return detailsFor(grant);
}

export function getOwnedClient(grant: FixtureGrant): PrismaClient {
  return detailsFor(grant).client;
}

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
    password: details.password,
  };
}

/** Remove only the container this grant created, after fresh ownership proof. */
export async function stopMigrationFixture(grant: FixtureGrant): Promise<void> {
  const details = detailsFor(grant);
  try {
    await details.client.$disconnect();
    inspectOwnership(details.containerId, details.runLabel);
    docker(['rm', '-f', details.containerId]);
    removeFixtureSocket(details.socket);
  } catch (error) {
    throw new MigrationOwnershipError(
      `fixture cleanup failed; container ${details.containerId}, run label ${details.runLabel}, directory ${details.socket.root}`,
      { cause: error },
    );
  }
  grants.delete(grant);
}
