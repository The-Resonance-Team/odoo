/** Independent ownership verification for an owned disposable fixture. */

import type { PrismaClient } from '@prisma/client';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { docker, inspectOwnership, parsePort } from './fixture-docker';

export interface EndpointDetails {
  readonly containerId: string;
  readonly runLabel: string;
  readonly database: string;
  readonly port: number;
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
  const mappedPort = parsePort(docker(['port', details.containerId, '5432/tcp']));
  if (mappedPort !== details.port) {
    throw new MigrationOwnershipError('fixture endpoint changed');
  }
  const rows = await details.client.$queryRaw<
    Array<{
      db: string;
      addr: string;
      port: number;
      schema: string;
      read_only: string;
    }>
  >`
    SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port,
           current_schema() AS schema, current_setting('transaction_read_only') AS read_only
  `;
  const endpoint = rows[0];
  // The client reaches the container through a loopback port mapping, so the
  // server reports its Docker network address and its internal port. Compare
  // those with the live container, not with the host binding.
  const containerIp = docker([
    'inspect',
    details.containerId,
    '--format',
    '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}',
  ]);
  if (
    rows.length !== 1 ||
    endpoint?.db !== details.database ||
    endpoint?.addr?.split('/')[0] !== containerIp ||
    Number(endpoint?.port) !== 5432 ||
    endpoint?.schema !== 'public' ||
    endpoint?.read_only !== 'off'
  ) {
    throw new MigrationOwnershipError('connected endpoint is not the granted fixture');
  }
}
