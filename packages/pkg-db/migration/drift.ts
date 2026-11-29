import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dockerEnv, runPrisma } from './fixture-docker';
import { getOwnedDetails, getOwnedEndpoint } from './fixture';
import { createFixtureDatabase, fixtureUrl } from './fixture-deploy';
import type { FixtureGrant } from './fixture';
import { verifyOwnedEndpoint } from './ownership';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Run the schema drift check against the owned fixture; no secrets returned. */
export async function checkMigrationDrift(
  grant: FixtureGrant,
): Promise<{ status: number | null; output: string }> {
  const details = getOwnedDetails(grant);
  await verifyOwnedEndpoint(details);
  const endpoint = getOwnedEndpoint(grant);
  const shadow = `odoo_shadow_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  createFixtureDatabase(details.containerId, shadow);
  const url = fixtureUrl(endpoint.database, endpoint.password);
  const shadowUrl = fixtureUrl(shadow, endpoint.password);
  const result = runPrisma(
    details.containerId,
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
