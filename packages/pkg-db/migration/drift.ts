import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dockerEnv, runPrisma } from './fixture-docker';
import { fixtureAdmin, getOwnedDetails, getOwnedEndpoint } from './fixture';
import type { FixtureGrant } from './fixture';
import { verifyOwnedEndpoint } from './ownership';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Run the schema drift check against the owned fixture; no secrets returned. */
export async function checkMigrationDrift(
  grant: FixtureGrant,
): Promise<{ status: number | null; output: string }> {
  await verifyOwnedEndpoint(getOwnedDetails(grant));
  const endpoint = getOwnedEndpoint(grant);
  const shadow = `odoo_shadow_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const admin = fixtureAdmin(endpoint.host, endpoint.port, endpoint.password);
  await admin.unsafe(`CREATE DATABASE ${shadow}`).finally(() => admin.close());
  const url = `postgresql://postgres:${endpoint.password}@${endpoint.host}:${endpoint.port}/${endpoint.database}`;
  const shadowUrl = `postgresql://postgres:${endpoint.password}@${endpoint.host}:${endpoint.port}/${shadow}`;
  const result = runPrisma(
    [
      'migrate',
      'diff',
      '--from-migrations',
      'prisma/migrations',
      '--to-schema',
      'prisma',
      '--exit-code',
    ],
    { ...dockerEnv(), DATABASE_URL: url, SHADOW_DATABASE_URL: shadowUrl },
    PACKAGE_ROOT,
  );
  return {
    status: result.status,
    output: result.stdout.replaceAll(url, '[redacted-url]').replaceAll(shadowUrl, '[redacted-url]'),
  };
}
