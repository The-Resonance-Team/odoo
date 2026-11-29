import {
  discoverMigrationEvidence,
  enforceMigrationVersions,
  invalidateMigrationCheckpoints,
  persistMigrationEvidence,
  type EvidenceRow,
} from './checkpoint';
import type { MigrationMapping, MigrationRequest, MigrationResult } from './contract';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationVerificationRequiredError,
} from './errors';
import { getOwnedClient, type FixtureGrant } from './fixture';
import { preflight } from './preflight';
import { snapshotPlanRequest } from './snapshot';
import { canonicalHash, validateBatch } from './validation';

/**
 * Concrete, data-driven plan migration. The analytic owner passes validated
 * source data, not a callback. Plan rows, mappings, and the checkpoint
 * commit in one transaction; no raw SQL or arbitrary write surface is public.
 */
export async function commitAnalyticPlanBatch(
  grant: FixtureGrant,
  submitted: MigrationRequest,
): Promise<MigrationResult> {
  const request = snapshotPlanRequest(submitted);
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

    await enforceMigrationVersions(raw, installation, request.source, scope);

    const scopeKey = { sourceInstallation: installation, scope };
    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findUnique({
      where: { migration_checkpoint_key: checkpointKey },
    });

    const identities = request.batch.items.map((item) => ({
      sourceModel: item.model,
      sourceRecordId: item.recordId,
    }));
    const newEvidence: EvidenceRow[] = request.batch.items
      .filter((item) => item.unresolvedSourceValue !== undefined)
      .map((item) => ({
        sourceModel: item.model,
        sourceRecordId: item.recordId,
        sourceValue: item.unresolvedSourceValue ?? '',
        scope,
      }));
    const state = await discoverMigrationEvidence(
      raw,
      installation,
      scope,
      identities,
      newEvidence,
    );

    if (!state.blocked && checkpoint && checkpoint.contentHash !== contentHash) {
      throw new MigrationBatchChangedError('completed batch key replayed with different content');
    }

    await persistMigrationEvidence(raw, installation, newEvidence);
    if (state.blocked) {
      await invalidateMigrationCheckpoints(raw, installation, scope, state);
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
