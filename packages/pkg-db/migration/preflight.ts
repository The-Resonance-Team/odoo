import type { FixtureGrant } from './fixture';
import { getOwnedDetails } from './fixture';
import { verifyFixtureGrant } from './ownership';
import type {
  MigrationAccountRequest,
  MigrationCurrencyRequest,
  MigrationPartnerRequest,
  MigrationRequest,
} from './contract';
import { MigrationPreflightError } from './errors';
import { requireText } from './validation';

const requirePreflightText = (value: string, label: string): void =>
  requireText(value, label, MigrationPreflightError);

/**
 * Every execution names its source and target and proves that the connected
 * endpoint is the exact disposable fixture this run owns. The proof is a live
 * container inspection plus endpoint identity from the database, not a copied
 * row in the database.
 */
export async function preflight(
  grant: FixtureGrant,
  request:
    | MigrationRequest
    | MigrationAccountRequest
    | MigrationCurrencyRequest
    | MigrationPartnerRequest,
): Promise<void> {
  requirePreflightText(request.source.installation, 'source installation');
  requirePreflightText(request.source.version, 'source version');
  requirePreflightText(request.source.addonProfile, 'addon profile');
  requirePreflightText(request.source.scriptVersion, 'script version');
  requirePreflightText(request.batch.scope, 'batch scope');
  requirePreflightText(request.batch.batchKey, 'batch key');
  if (!Array.isArray(request.batch.items)) {
    throw new MigrationPreflightError('batch items are required');
  }
  // Runtime mode allowlist is checked before any grant lookup: an invalid
  // mode is refused even when the caller supplies a forged grant.
  if (String(request.target.mode) !== 'disposable-fixture') {
    throw new MigrationPreflightError('only disposable-fixture execution is allowed');
  }
  requirePreflightText(request.target.database, 'target database');
  requirePreflightText(request.target.runLabel, 'target run label');
  await verifyFixtureGrant(
    getOwnedDetails(grant),
    request.target.database,
    request.target.runLabel,
    String(request.target.mode),
  );
}
