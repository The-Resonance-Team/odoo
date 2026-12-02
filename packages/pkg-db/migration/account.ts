import {
  MIGRATION_TX_OPTIONS,
  discoverMigrationEvidence,
  enforceMigrationVersions,
  invalidateMigrationCheckpoints,
  identityKey,
} from './checkpoint';
import type { EvidenceRow, Identity } from './checkpoint';
import { chunks } from './chunks';
import type {
  MigrationAccountMapping,
  MigrationAccountRequest,
  MigrationAccountResult,
} from './contract';
import {
  MigrationBatchChangedError,
  MigrationConflictError,
  MigrationVerificationRequiredError,
} from './errors';
import { distinctEvidence, persistMigrationEvidence } from './evidence-write';
import { getOwnedClient } from './fixture';
import type { FixtureGrant } from './fixture';
import { preflight } from './preflight';
import { snapshotAccountRequest } from './snapshot';
import { canonicalAccountHash, validateAccountBatch } from './validation';

const PLAN_MODEL = 'account.analytic.plan';
const ACCOUNT_MODEL = 'account.analytic.account';

function storedName(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && 'en_US' in value) {
    return (value as { en_US?: unknown }).en_US;
  }
  return undefined;
}

/**
 * Concrete, data-driven analytic-account tracer. A source plan reference is a
 * source identity resolved only through the existing mapping for this
 * installation and model; no canonical id is guessed. Account rows, their
 * distinct mappings, and their checkpoint commit in one transaction. No
 * company importer, hierarchy, generic transaction, or raw client is exposed.
 */
export async function commitAnalyticAccountBatch(
  grant: FixtureGrant,
  submitted: MigrationAccountRequest,
): Promise<MigrationAccountResult> {
  const request = snapshotAccountRequest(submitted);
  await preflight(grant, request);
  validateAccountBatch(request.batch);
  const client = getOwnedClient(grant);
  const installation = request.source.installation;
  const scope = request.batch.scope;
  const contentHash = canonicalAccountHash(request.batch);

  return client.$transaction(async (raw) => {
    await raw.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installation}))`;
    await enforceMigrationVersions(raw, installation, request.source, scope);

    const scopeKey = { sourceInstallation: installation, scope };
    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findFirst({
      where: checkpointKey,
    });

    // Resolve plan references by source identity only. An equal number never
    // equates an unmapped source plan with a canonical plan row.
    const planMappings = await raw.migrationSourceMapping.findMany({
      where: {
        sourceInstallation: installation,
        sourceModel: PLAN_MODEL,
      },
      include: { plan: { select: { parentId: true } } },
    });
    const plansByKey = new Map(
      planMappings
        .filter(
          (mapping) =>
            mapping.sourceInstallation === installation && mapping.sourceModel === PLAN_MODEL,
        )
        .map((mapping) => [
          identityKey({
            sourceModel: mapping.sourceModel,
            sourceRecordId: mapping.sourceRecordId,
          }),
          mapping,
        ]),
    );

    const accountIdentities: Identity[] = request.batch.items.map((item) => ({
      sourceModel: ACCOUNT_MODEL,
      sourceRecordId: item.recordId,
    }));
    const planIdentities: Identity[] = request.batch.items.map((item) => ({
      sourceModel: PLAN_MODEL,
      sourceRecordId: item.planRef,
    }));
    // One checkpoint claims each identity once; the plan identity is durable
    // dependency evidence for late quarantine of an already mapped plan.
    const identities = [
      ...new Map(
        [...accountIdentities, ...planIdentities].map((identity) => [
          identityKey(identity),
          identity,
        ]),
      ).values(),
    ];

    const newEvidence: EvidenceRow[] = [];
    request.batch.items.forEach((item) => {
      if (item.unresolvedSourceValue !== undefined) {
        newEvidence.push({
          sourceModel: ACCOUNT_MODEL,
          sourceRecordId: item.recordId,
          sourceValue: item.unresolvedSourceValue,
          scope,
        });
      }
      // A non-null legacy company id is preserved as unresolved evidence and
      // never written into the canonical company FK.
      if (typeof item.companyRef === 'string') {
        newEvidence.push({
          sourceModel: ACCOUNT_MODEL,
          sourceRecordId: item.recordId,
          sourceValue: item.companyRef,
          sourceKind: 'account-company',
          scope,
        });
      }
      // Missing plans and child plans are evidence about THIS account's
      // reference, not about the independently imported plan record. Accounts
      // cannot claim child support until ancestor dependencies are implemented.
      const plan = plansByKey.get(
        identityKey({
          sourceModel: PLAN_MODEL,
          sourceRecordId: item.planRef,
        }),
      );
      if (!plan || plan.plan.parentId !== null) {
        newEvidence.push({
          sourceModel: ACCOUNT_MODEL,
          sourceRecordId: item.recordId,
          sourceValue: item.planRef,
          sourceKind: 'account-plan',
          scope,
        });
      }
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

    const accountMappings = await raw.migrationAccountMapping.findMany({
      where: { sourceInstallation: installation, sourceModel: ACCOUNT_MODEL },
      include: { account: { select: { name: true, planId: true } } },
    });
    const accountsBySource = new Map(
      accountMappings
        .filter(
          (mapping) =>
            mapping.sourceInstallation === installation && mapping.sourceModel === ACCOUNT_MODEL,
        )
        .map((mapping) => [mapping.sourceRecordId, mapping]),
    );
    const mappedBeforeBatch = new Set(accountsBySource.keys());
    const mappings: MigrationAccountMapping[] = [];
    await request.batch.items.reduce(async (previous, item) => {
      await previous;
      if (item.expectedAccountId !== undefined && !mappedBeforeBatch.has(item.recordId)) {
        throw new MigrationConflictError('expected account id has no existing mapping');
      }
      const planMapping = plansByKey.get(
        identityKey({ sourceModel: PLAN_MODEL, sourceRecordId: item.planRef }),
      );
      if (!planMapping) {
        throw new MigrationVerificationRequiredError('source plan is not mapped');
      }
      const existing = accountsBySource.get(item.recordId);
      if (existing) {
        if (item.expectedAccountId !== undefined && item.expectedAccountId !== existing.accountId) {
          throw new MigrationConflictError('legacy identity maps to a different account row');
        }
        if (existing.account.planId !== planMapping.planId) {
          throw new MigrationVerificationRequiredError(
            'source plan changed for an existing account',
          );
        }
        if (storedName(existing.account.name) !== item.sourceAccountName) {
          throw new MigrationVerificationRequiredError(
            'source account name changed for an existing mapping',
          );
        }
        mappings.push({
          model: item.model,
          recordId: item.recordId,
          accountId: existing.accountId,
          planId: planMapping.planId,
          created: false,
        });
        return;
      }
      const account = await raw.analyticAccount.create({
        data: {
          name: { en_US: item.sourceAccountName },
          planId: planMapping.planId,
        },
      });
      const mapping = await raw.migrationAccountMapping.create({
        data: {
          sourceInstallation: installation,
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          accountId: account.id,
        },
      });
      accountsBySource.set(item.recordId, {
        ...mapping,
        account: { name: account.name, planId: account.planId },
      });
      mappings.push({
        model: item.model,
        recordId: item.recordId,
        accountId: account.id,
        planId: planMapping.planId,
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
