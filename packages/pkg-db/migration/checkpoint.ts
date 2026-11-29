/** Internal checkpoint mechanics shared by the plan and account tracers. */

import type { PrismaClient } from '@prisma/client';
import type { MigrationSource } from './contract';
import { MigrationVerificationRequiredError } from './errors';

/** The transaction delegate shape passed to Prisma's callback. */
export type MigrationTx = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$extends' | '$on' | '$use'
>;

export interface Identity {
  readonly sourceModel: string;
  readonly sourceRecordId: string;
}

export type EvidenceKind =
  | 'source-value'
  | 'plan-parent'
  | 'plan-root'
  | 'account-plan'
  | 'account-company';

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
  const scriptDescriptor = await raw.migrationRunDescriptor.findUnique({
    where: { migration_run_descriptor_key: scopeKey },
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
  const where = {
    sourceInstallation: installation,
    OR: [...identities, { scope }],
  };
  const select = {
    sourceModel: true,
    sourceRecordId: true,
    scope: true,
  } as const;
  const [legacy, typed] = await Promise.all([
    raw.migrationUnresolvedReference.findMany({ where, select }),
    raw.migrationTypedEvidence.findMany({ where, select }),
  ]);
  const evidence = [...legacy, ...typed];
  const recordedBlock = await raw.migrationBlockedScope.findFirst({
    where: { sourceInstallation: installation, scope },
    select: { id: true },
  });
  const unresolvedIdentities = [
    ...evidence.map((row) => ({
      sourceModel: row.sourceModel,
      sourceRecordId: row.sourceRecordId,
    })),
    ...newEvidence.map((row) => ({
      sourceModel: row.sourceModel,
      sourceRecordId: row.sourceRecordId,
    })),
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
    blocked: evidence.length > 0 || newEvidence.length > 0 || recordedBlock !== null,
  };
}

export async function persistMigrationEvidence(
  raw: MigrationTx,
  installation: string,
  newEvidence: readonly EvidenceRow[],
): Promise<void> {
  // Both callers hold the installation transaction lock before discovery.
  // Exact comparisons avoid indexing or truncating unbounded source text.
  await newEvidence.reduce(async (previous, row) => {
    await previous;
    const data = {
      ...row,
      sourceInstallation: installation,
      sourceKind: row.sourceKind ?? 'source-value',
    };
    const existing = await raw.migrationTypedEvidence.findFirst({
      where: data,
      select: { id: true },
    });
    if (!existing) await raw.migrationTypedEvidence.create({ data });
  }, Promise.resolve());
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
  const claimed = unresolvedIdentities.length
    ? await raw.migrationCheckpointIdentity.findMany({
        where: {
          sourceInstallation: installation,
          OR: [...unresolvedIdentities],
        },
        select: { checkpointId: true, sourceModel: true, sourceRecordId: true },
      })
    : [];
  const claimedIds = [...new Set(claimed.map((row) => row.checkpointId))];
  const claimedCheckpoints = claimedIds.length
    ? await raw.migrationCheckpoint.findMany({
        where: { id: { in: claimedIds } },
        select: { id: true, scope: true },
      })
    : [];
  const scopeById = new Map(claimedCheckpoints.map((row) => [row.id, row.scope]));
  claimed.forEach((row) => {
    const checkpointScope = scopeById.get(row.checkpointId);
    if (checkpointScope) addAffectedScope(identityScopes, row, checkpointScope);
  });
  if (claimedIds.length > 0) {
    await raw.migrationCheckpoint.deleteMany({
      where: { sourceInstallation: installation, id: { in: claimedIds } },
    });
  }
  const blockedRows = [...identityScopes.values()].flatMap(({ identity, scopes }) =>
    [...scopes].map((blockedScope) => ({
      sourceInstallation: installation,
      scope: blockedScope,
      sourceModel: identity.sourceModel,
      sourceRecordId: identity.sourceRecordId,
    })),
  );
  if (blockedRows.length > 0) {
    await raw.migrationBlockedScope.createMany({
      data: blockedRows,
      skipDuplicates: true,
    });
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
