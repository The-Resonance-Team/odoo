import type { MigrationMapping, MigrationRequest, MigrationResult } from './contract';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationVerificationRequiredError,
} from './errors';
import { getOwnedClient, type FixtureGrant } from './fixture';
import { preflight } from './preflight';
import { canonicalHash, validateBatch } from './validation';

/**
 * Concrete, data-driven plan migration. The analytic owner passes validated
 * source data, not a callback. Plan rows, mappings, and the checkpoint
 * commit in one transaction; no raw SQL or arbitrary write surface is public.
 */
export async function commitAnalyticPlanBatch(
  grant: FixtureGrant,
  request: MigrationRequest,
): Promise<MigrationResult> {
  await preflight(grant, request);
  validateBatch(request.batch);
  const client = getOwnedClient(grant);
  const installation = request.source.installation;
  const scope = request.batch.scope;
  const contentHash = canonicalHash(request.batch);

  return client.$transaction(async (raw) => {
    // Serialize the whole installation: a scope-level lock would let two
    // scopes race a shared identity. This caps throughput to one batch per
    // installation; a finer-grained design is considered only after measured
    // need and must preserve this safety invariant (tracking: #30).
    await raw.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installation}))`;

    // Source version and addon profile belong to the installation, not the
    // scope; a new scope cannot silently carry a changed source.
    const sourceKey = { sourceInstallation: installation };
    const sourceVersion = await raw.migrationSourceVersion.findFirst({
      where: sourceKey,
    });
    if (
      sourceVersion &&
      (sourceVersion.sourceVersion !== request.source.version ||
        sourceVersion.addonProfile !== request.source.addonProfile)
    ) {
      throw new MigrationVerificationRequiredError(
        'source version or addon profile changed for this installation',
      );
    }
    if (!sourceVersion) {
      await raw.migrationSourceVersion.create({
        data: {
          ...sourceKey,
          sourceVersion: request.source.version,
          addonProfile: request.source.addonProfile,
        },
      });
    }

    const scopeKey = { sourceInstallation: installation, scope };
    const scriptDescriptor = await raw.migrationRunDescriptor.findUnique({
      where: { migration_run_descriptor_key: scopeKey },
    });
    if (scriptDescriptor && scriptDescriptor.scriptVersion !== request.source.scriptVersion) {
      throw new MigrationVerificationRequiredError('script version changed for this scope');
    }
    if (!scriptDescriptor) {
      await raw.migrationRunDescriptor.create({
        data: { ...scopeKey, scriptVersion: request.source.scriptVersion },
      });
    }

    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findUnique({
      where: { migration_checkpoint_key: checkpointKey },
    });

    // Evidence is discovered before the hash check: preserving a source value
    // matters more than preserving a stale completed checkpoint.
    const identities = request.batch.items.map((item) => ({
      sourceModel: item.model,
      sourceRecordId: item.recordId,
    }));
    const newEvidence = request.batch.items
      .filter((item) => item.unresolvedSourceValue !== undefined)
      .map((item) => ({
        sourceInstallation: installation,
        sourceModel: item.model,
        sourceRecordId: item.recordId,
        sourceValue: item.unresolvedSourceValue ?? '',
        scope,
      }));
    const evidence = await raw.migrationUnresolvedReference.findMany({
      where: {
        sourceInstallation: installation,
        OR: [...identities, { scope }],
      },
      select: { sourceModel: true, sourceRecordId: true, scope: true },
    });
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
    const identityKey = (identity: { sourceModel: string; sourceRecordId: string }) =>
      `${identity.sourceModel}\u0000${identity.sourceRecordId}`;
    const identityScopes = new Map<
      string,
      { identity: (typeof unresolvedIdentities)[number]; scopes: Set<string> }
    >();
    const addAffected = (
      identity: { sourceModel: string; sourceRecordId: string },
      affected: string,
    ) => {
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
    // Plain replay in a new scope: record it only for identities with evidence
    // elsewhere; unrelated batch items must not inherit the block.
    const evidenceKeys = new Set(evidence.map((row) => identityKey(row)));
    identities.forEach((identity) => {
      if (evidenceKeys.has(identityKey(identity))) addAffected(identity, scope);
    });
    newEvidence.forEach((row) => addAffected(row, scope));
    const blocked = evidence.length > 0 || newEvidence.length > 0 || recordedBlock !== null;

    if (!blocked && checkpoint && checkpoint.contentHash !== contentHash) {
      throw new MigrationBatchChangedError('completed batch key replayed with different content');
    }

    if (newEvidence.length > 0) {
      await raw.migrationUnresolvedReference.createMany({
        data: newEvidence,
        skipDuplicates: true,
      });
    }
    if (blocked) {
      // Only identities that are actually unresolved may invalidate checkpoints
      // outside the current scope; unrelated independent history is preserved.
      const claimed = unresolvedIdentities.length
        ? await raw.migrationCheckpointIdentity.findMany({
            where: {
              sourceInstallation: installation,
              OR: unresolvedIdentities,
            },
            select: {
              checkpointId: true,
              sourceModel: true,
              sourceRecordId: true,
            },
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
        if (checkpointScope) addAffected(row, checkpointScope);
      });
      // A checkpoint records one batch: invalidate only batches whose identity
      // rows claim an unresolved identity. MigrationBlockedScope stops future
      // work in the affected scopes, but it does not void an independent
      // completed batch that happens to share one of those scopes.
      await raw.migrationCheckpoint.deleteMany({
        where: { sourceInstallation: installation, id: { in: claimedIds } },
      });
      // Persist only the scope/identity pairs with real provenance: evidence
      // locations and checkpoints that actually claimed the identity.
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
      return { mappings: [], checkpoint: null, blockedScopes: [scope] };
    }

    const mappings: MigrationMapping[] = [];
    await request.batch.items.reduce(async (previous, item, index) => {
      await previous;
      const existing = await raw.migrationSourceMapping.findUnique({
        where: {
          migration_legacy_identity_key: {
            sourceInstallation: installation,
            sourceModel: item.model,
            sourceRecordId: item.recordId,
          },
        },
      });
      if (existing) {
        if (item.expectedPlanId !== undefined && item.expectedPlanId !== existing.planId) {
          throw new MigrationConflictError('legacy identity maps to a different plan row');
        }
        const plan = await raw.analyticPlan.findUnique({
          where: { id: existing.planId },
        });
        const stored = plan?.name;
        const storedName =
          typeof stored === 'object' && stored !== null && 'en_US' in stored
            ? (stored as { en_US?: unknown }).en_US
            : undefined;
        if (storedName !== item.sourcePlanName) {
          throw new MigrationVerificationRequiredError(
            'source plan name changed for an existing mapping',
          );
        }
        mappings.push({
          model: item.model,
          recordId: item.recordId,
          planId: existing.planId,
          created: false,
        });
        return;
      }
      // An expected id may only verify an existing mapping; it can never be
      // accepted because a newly generated id happens to have that value.
      if (item.expectedPlanId !== undefined) {
        throw new MigrationConflictError('expected plan id has no existing mapping');
      }
      const plan = await raw.analyticPlan.create({
        data: {
          name: { en_US: request.batch.items[index]?.sourcePlanName ?? '' },
        },
      });
      await raw.migrationSourceMapping.create({
        data: {
          sourceInstallation: installation,
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          planId: plan.id,
        },
      });
      mappings.push({
        model: item.model,
        recordId: item.recordId,
        planId: plan.id,
        created: true,
      });
    }, Promise.resolve());
    if (!checkpoint) {
      const created = await raw.migrationCheckpoint.create({
        data: {
          ...scopeKey,
          batchKey: request.batch.batchKey,
          sourceVersion: request.source.version,
          addonProfile: request.source.addonProfile,
          scriptVersion: request.source.scriptVersion,
          contentHash,
          mappedCount: mappings.length,
        },
      });
      await raw.migrationCheckpointIdentity.createMany({
        data: identities.map((identity) => ({
          checkpointId: created.id,
          sourceInstallation: installation,
          sourceModel: identity.sourceModel,
          sourceRecordId: identity.sourceRecordId,
        })),
      });
    }
    return {
      mappings,
      checkpoint: { scope, batchKey: request.batch.batchKey },
      blockedScopes: [],
    };
  });
}
