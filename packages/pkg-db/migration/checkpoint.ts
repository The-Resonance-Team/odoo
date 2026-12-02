/** Internal checkpoint mechanics shared by the migration tracers. */

import type { PrismaClient } from '@prisma/client';
import { chunks } from './chunks';
import type { MigrationSource } from './contract';
import { MigrationVerificationRequiredError } from './errors';

/** The transaction delegate shape passed to Prisma's callback. */
export type MigrationTx = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$extends' | '$on' | '$use'
>;

export const MIGRATION_TX_OPTIONS = {
  isolationLevel: 'ReadCommitted',
  timeout: 30_000,
} as const;

export interface Identity {
  readonly sourceModel: string;
  readonly sourceRecordId: string;
}

export type EvidenceKind =
  | 'source-value'
  | 'plan-parent'
  | 'plan-root'
  | 'account-plan'
  | 'account-company'
  | 'currency-code'
  | 'currency-symbol'
  | 'currency-conflict'
  | 'partner-scalar'
  | 'partner-reference'
  | 'partner-deferred'
  | 'partner-item';

export interface EvidenceRow extends Identity {
  readonly sourceValue: string;
  readonly scope: string;
  readonly sourceKind?: EvidenceKind;
}

/** One internal identity key for all checkpoint evidence and dependencies. */
export function identityKey(identity: Identity): string {
  return `${identity.sourceModel}\u0000${identity.sourceRecordId}`;
}

export interface EvidenceState {
  readonly identityScopes: ReadonlyMap<string, { identity: Identity; scopes: Set<string> }>;
  readonly unresolvedIdentities: readonly Identity[];
  readonly recordedIdentityKeys: ReadonlySet<string>;
  readonly blocked: boolean;
}

/** Source/version and script version are fixed before any business write. */
export async function enforceMigrationVersions(
  raw: MigrationTx,
  installation: string,
  source: MigrationSource,
  scope: string,
): Promise<void> {
  const sourceKey = { sourceInstallation: installation };
  const sourceVersion = await raw.migrationSourceVersion.findFirst({
    where: sourceKey,
  });
  if (
    sourceVersion &&
    (sourceVersion.sourceVersion !== source.version ||
      sourceVersion.addonProfile !== source.addonProfile)
  ) {
    throw new MigrationVerificationRequiredError(
      'source version or addon profile changed for this installation',
    );
  }
  if (!sourceVersion) {
    await raw.migrationSourceVersion.create({
      data: {
        ...sourceKey,
        sourceVersion: source.version,
        addonProfile: source.addonProfile,
      },
    });
  }

  const scopeKey = { sourceInstallation: installation, scope };
  const scriptDescriptor = await raw.migrationRunDescriptor.findFirst({
    where: scopeKey,
  });
  if (scriptDescriptor && scriptDescriptor.scriptVersion !== source.scriptVersion) {
    throw new MigrationVerificationRequiredError('script version changed for this scope');
  }
  if (!scriptDescriptor) {
    await raw.migrationRunDescriptor.create({
      data: { ...scopeKey, scriptVersion: source.scriptVersion },
    });
  }
}

/**
 * Evidence is discovered before the replay hash check: preserving a source
 * value matters more than keeping a stale completed checkpoint.
 */
export async function discoverMigrationEvidence(
  raw: MigrationTx,
  installation: string,
  scope: string,
  identities: readonly Identity[],
  newEvidence: readonly EvidenceRow[],
): Promise<EvidenceState> {
  const where = { sourceInstallation: installation };
  const select = {
    sourceInstallation: true,
    sourceModel: true,
    sourceRecordId: true,
    scope: true,
  } as const;
  const [legacy, typed] = await Promise.all([
    raw.migrationUnresolvedReference.findMany({ where, select }),
    raw.migrationTypedEvidence.findMany({ where, select }),
  ]);
  const identityKeys = new Set(identities.map(identityKey));
  const evidence = [...legacy, ...typed].filter(
    (row) =>
      row.sourceInstallation === installation &&
      (row.scope === scope || identityKeys.has(identityKey(row))),
  );
  const recordedBlock = await raw.migrationBlockedScope.findFirst({
    where: { sourceInstallation: installation, scope },
    select: { id: true },
  });
  const unresolvedIdentities = [
    ...new Map(
      [...evidence, ...newEvidence].map((row) => [
        identityKey(row),
        { sourceModel: row.sourceModel, sourceRecordId: row.sourceRecordId },
      ]),
    ).values(),
  ];
  const identityScopes = new Map<string, { identity: Identity; scopes: Set<string> }>();
  const addAffected = (identity: Identity, affected: string) => {
    const key = identityKey(identity);
    const entry = identityScopes.get(key) ?? {
      identity,
      scopes: new Set<string>(),
    };
    entry.scopes.add(affected);
    identityScopes.set(key, entry);
  };
  evidence.forEach((row) =>
    addAffected({ sourceModel: row.sourceModel, sourceRecordId: row.sourceRecordId }, row.scope),
  );
  const evidenceKeys = new Set(evidence.map((row) => identityKey(row)));
  identities.forEach((identity) => {
    if (evidenceKeys.has(identityKey(identity))) addAffected(identity, scope);
  });
  newEvidence.forEach((row) => addAffected(row, scope));
  return {
    identityScopes,
    unresolvedIdentities,
    recordedIdentityKeys: evidenceKeys,
    blocked: evidence.length > 0 || newEvidence.length > 0 || recordedBlock !== null,
  };
}

/**
 * Invalidate only checkpoints whose identity rows claim an unresolved identity.
 * Independent history survives; the affected scopes stay blocked for new work.
 */
export async function invalidateMigrationCheckpoints(
  raw: MigrationTx,
  installation: string,
  scope: string,
  state: EvidenceState,
): Promise<void> {
  const { identityScopes, unresolvedIdentities } = state;
  const unresolvedKeys = new Set(unresolvedIdentities.map(identityKey));
  const candidates = unresolvedKeys.size
    ? await raw.migrationCheckpointIdentity.findMany({
        where: { sourceInstallation: installation },
        select: {
          checkpointId: true,
          sourceInstallation: true,
          sourceModel: true,
          sourceRecordId: true,
        },
      })
    : [];
  const claimed = candidates.filter(
    (row) => row.sourceInstallation === installation && unresolvedKeys.has(identityKey(row)),
  );
  const claimedIds = [...new Set(claimed.map((row) => row.checkpointId))];
  const claimedCheckpoints = (
    await Promise.all(
      chunks(claimedIds).map((ids) =>
        raw.migrationCheckpoint.findMany({
          where: { id: { in: ids } },
          select: { id: true, scope: true },
        }),
      ),
    )
  ).flat();
  const scopeById = new Map(claimedCheckpoints.map((row) => [row.id, row.scope]));
  claimed.forEach((row) => {
    const checkpointScope = scopeById.get(row.checkpointId);
    if (checkpointScope) addAffectedScope(identityScopes, row, checkpointScope);
  });
  await Promise.all(
    chunks(claimedIds).map((ids) =>
      raw.migrationCheckpoint.deleteMany({
        where: { sourceInstallation: installation, id: { in: ids } },
      }),
    ),
  );
  const blockedRows = [...identityScopes.values()].flatMap(({ identity, scopes }) =>
    [...scopes].map((blockedScope) => ({
      sourceInstallation: installation,
      scope: blockedScope,
      sourceModel: identity.sourceModel,
      sourceRecordId: identity.sourceRecordId,
    })),
  );
  if (blockedRows.length > 0) {
    const existing = await raw.migrationBlockedScope.findMany({
      where: { sourceInstallation: installation },
      select: { scope: true, sourceModel: true, sourceRecordId: true },
    });
    const key = (row: { scope: string; sourceModel: string; sourceRecordId: string }) =>
      JSON.stringify([row.scope, row.sourceModel, row.sourceRecordId]);
    const existingKeys = new Set(existing.map(key));
    await Promise.all(
      chunks(blockedRows.filter((row) => !existingKeys.has(key(row)))).map((data) =>
        raw.migrationBlockedScope.createMany({ data, skipDuplicates: true }),
      ),
    );
  }
}

function addAffectedScope(
  identityScopes: ReadonlyMap<string, { identity: Identity; scopes: Set<string> }>,
  identity: Identity,
  affected: string,
): void {
  const entry = identityScopes.get(identityKey(identity));
  if (entry) entry.scopes.add(affected);
}
