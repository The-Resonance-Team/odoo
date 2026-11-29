import type { FixtureGrant } from './fixture';
import { getOwnedDetails } from './fixture';
import { verifyFixtureGrant } from './ownership';
import type { MigrationRequest } from './contract';
import { MigrationPreflightError } from './errors';

function requireText(value: string, label: string): void {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new MigrationPreflightError(`${label} is required`);
  }
}

/**
 * Every execution names its source and target and proves that the connected
 * endpoint is the exact disposable fixture this run owns. The proof is a live
 * container inspection plus endpoint identity from the database, not a copied
 * row in the database.
 */
export async function preflight(grant: FixtureGrant, request: MigrationRequest): Promise<void> {
  requireText(request.source.installation, 'source installation');
  requireText(request.source.version, 'source version');
  requireText(request.source.addonProfile, 'addon profile');
  requireText(request.source.scriptVersion, 'script version');
  requireText(request.batch.scope, 'batch scope');
  requireText(request.batch.batchKey, 'batch key');
  if (!Array.isArray(request.batch.items)) {
    throw new MigrationPreflightError('batch items are required');
  }
  // Runtime mode allowlist is checked before any grant lookup: an invalid
  // mode is refused even when the caller supplies a forged grant.
  if (String(request.target.mode) !== 'disposable-fixture') {
    throw new MigrationPreflightError('only disposable-fixture execution is allowed');
  }
  requireText(request.target.database, 'target database');
  requireText(request.target.runLabel, 'target run label');
  await verifyFixtureGrant(
    getOwnedDetails(grant),
    request.target.database,
    request.target.runLabel,
    String(request.target.mode),
  );
}
