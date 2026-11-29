import {
  MIGRATION_TX_OPTIONS,
  discoverMigrationEvidence,
  enforceMigrationVersions,
  invalidateMigrationCheckpoints,
  identityKey,
} from './checkpoint';
import type { EvidenceRow } from './checkpoint';
import { chunks } from './chunks';
import type { MigrationMapping, MigrationRequest, MigrationResult } from './contract';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationVerificationRequiredError,
} from './errors';
import { distinctEvidence, persistMigrationEvidence } from './evidence-write';
import { getOwnedClient } from './fixture';
import type { FixtureGrant } from './fixture';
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
    const checkpoint = await raw.migrationCheckpoint.findFirst({
      where: checkpointKey,
    });

    const parentRefs = request.batch.items.flatMap((item) =>
      item.parentRef?.trim() ? [item.parentRef] : [],
    );
    const existingMappings = await raw.migrationSourceMapping.findMany({
      where: {
        sourceInstallation: installation,
        sourceModel: 'account.analytic.plan',
      },
      include: { plan: { select: { name: true, parentId: true } } },
    });
    const mappingsBySource = new Map(
      existingMappings
        .filter(
          (mapping) =>
            mapping.sourceInstallation === installation &&
            mapping.sourceModel === 'account.analytic.plan',
        )
        .map((mapping) => [mapping.sourceRecordId, mapping]),
    );
    const identities = [
      ...new Map(
        [
          ...request.batch.items.map((item) => ({
            sourceModel: item.model,
            sourceRecordId: item.recordId,
          })),
          ...parentRefs.map((sourceRecordId) => ({
            sourceModel: 'account.analytic.plan',
            sourceRecordId,
          })),
        ].map((identity) => [identityKey(identity), identity]),
      ).values(),
    ];
    const newEvidence: EvidenceRow[] = request.batch.items
      .filter((item) => item.unresolvedSourceValue !== undefined)
      .map((item) => ({
        sourceModel: item.model,
        sourceRecordId: item.recordId,
        sourceValue: item.unresolvedSourceValue ?? '',
        scope,
      }));
    const parentsInBatch = new Map<string, Map<string, EvidenceRow>>();
    request.batch.items.forEach((item) => {
      const parentRef = item.parentRef?.trim() ? item.parentRef : null;
      const parent = parentRef === null ? undefined : mappingsBySource.get(parentRef);
      const existing = mappingsBySource.get(item.recordId);
      const sourceValue = item.parentRef ?? JSON.stringify({ parentRef: null });
      const sourceKind = item.parentRef === undefined ? 'plan-root' : 'plan-parent';
      const proposal: EvidenceRow = {
        sourceModel: item.model,
        sourceRecordId: item.recordId,
        sourceValue,
        sourceKind,
        scope,
      };
      const proposals = parentsInBatch.get(item.recordId) ?? new Map<string, EvidenceRow>();
      proposals.set(JSON.stringify([sourceKind, sourceValue]), proposal);
      parentsInBatch.set(item.recordId, proposals);
      if (
        (parentRef !== null &&
          (!parent || parent.plan.parentId !== null || parentRef === item.recordId)) ||
        (existing && existing.plan.parentId !== (parent?.planId ?? null))
      ) {
        newEvidence.push(proposal);
      }
    });
    parentsInBatch.forEach((proposals) => {
      if (proposals.size > 1) proposals.forEach((proposal) => newEvidence.push(proposal));
    });
    const evidence = distinctEvidence(newEvidence);
    const state = await discoverMigrationEvidence(raw, installation, scope, identities, evidence);

    if (!state.blocked && checkpoint && checkpoint.contentHash !== contentHash) {
      throw new MigrationBatchChangedError('completed batch key replayed with different content');
    }

    await persistMigrationEvidence(raw, installation, evidence);
    if (state.blocked) {
      await invalidateMigrationCheckpoints(raw, installation, scope, state);
      return { mappings: [], checkpoint: null, blockedScopes: [scope] };
    }

    const mappings: MigrationMapping[] = [];
    await request.batch.items.reduce(async (previous, item, index) => {
      await previous;
      const existing = mappingsBySource.get(item.recordId);
      if (existing) {
        if (item.expectedPlanId !== undefined && item.expectedPlanId !== existing.planId) {
          throw new MigrationConflictError('legacy identity maps to a different plan row');
        }
        const stored = existing.plan.name;
        const storedName =
          typeof stored === 'object' && stored !== null && 'en_US' in stored
            ? (stored as { en_US?: unknown }).en_US
            : undefined;
        if (storedName !== item.sourcePlanName) {
          throw new MigrationVerificationRequiredError(
            'source plan name changed for an existing mapping',
          );
        }
        const parentRef = item.parentRef?.trim() ? item.parentRef : null;
        const parentId = parentRef === null ? null : mappingsBySource.get(parentRef)?.planId;
        if (parentId === undefined || existing.plan.parentId !== parentId) {
          throw new MigrationVerificationRequiredError(
            'source parent changed for an existing plan',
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
      const parentRef = item.parentRef?.trim() ? item.parentRef : null;
      const parent = parentRef === null ? undefined : mappingsBySource.get(parentRef);
      if (parentRef !== null && !parent) {
        throw new MigrationVerificationRequiredError('source parent is not mapped');
      }
      const plan = await raw.analyticPlan.create({
        data: {
          name: { en_US: request.batch.items[index]?.sourcePlanName ?? '' },
          parentId: parent?.planId ?? null,
        },
      });
      const mapping = await raw.migrationSourceMapping.create({
        data: {
          sourceInstallation: installation,
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          planId: plan.id,
        },
      });
      mappingsBySource.set(item.recordId, {
        ...mapping,
        plan: { name: plan.name, parentId: plan.parentId },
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
      await Promise.all(
        chunks(identities).map((entries) =>
          raw.migrationCheckpointIdentity.createMany({
            data: entries.map((identity) => ({
              checkpointId: created.id,
              sourceInstallation: installation,
              sourceModel: identity.sourceModel,
              sourceRecordId: identity.sourceRecordId,
            })),
          }),
        ),
      );
    }
    return {
      mappings,
      checkpoint: { scope, batchKey: request.batch.batchKey },
      blockedScopes: [],
    };
  }, MIGRATION_TX_OPTIONS);
}
