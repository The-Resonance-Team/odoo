/** Independent ownership verification for an owned disposable fixture. */

import type { PrismaClient } from '@prisma/client';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { inspectOwnership } from './fixture-docker';
import { verifySocket } from './socket';
import type { FixtureSocket } from './socket';

export interface EndpointDetails {
  readonly containerId: string;
  readonly runLabel: string;
  readonly database: string;
  readonly socket: FixtureSocket;
  readonly client: PrismaClient;
}

export async function verifyFixtureGrant(
  details: EndpointDetails,
  database: string,
  runLabel: string,
  mode: string,
): Promise<void> {
  if (mode !== 'disposable-fixture') {
    throw new MigrationPreflightError('only disposable-fixture execution is allowed');
  }
  if (database !== details.database) {
    throw new MigrationPreflightError('target database does not match the granted fixture');
  }
  if (runLabel !== details.runLabel) {
    throw new MigrationOwnershipError('target run label does not match the granted fixture');
  }
  await verifyOwnedEndpoint(details);
}

export async function verifyOwnedEndpoint(details: EndpointDetails): Promise<void> {
  inspectOwnership(details.containerId, details.runLabel);
  verifySocket(details.socket, details.containerId);
  const rows = await details.client.$queryRaw<
    Array<{
      db: string;
      addr: string | null;
      port: number | null;
      schema: string;
      read_only: string;
    }>
  >`
    SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port,
           current_schema() AS schema, current_setting('transaction_read_only') AS read_only
  `;
  const endpoint = rows[0];
  if (
    rows.length !== 1 ||
    endpoint?.db !== details.database ||
    endpoint?.addr !== null ||
    endpoint?.port !== null ||
    endpoint?.schema !== 'public' ||
    endpoint?.read_only !== 'off'
  ) {
    throw new MigrationOwnershipError('connected endpoint is not the granted fixture');
  }
}
