import {
  MIGRATION_TX_OPTIONS,
  discoverMigrationEvidence,
  enforceMigrationVersions,
  identityKey,
  invalidateMigrationCheckpoints,
} from './checkpoint';
import type { EvidenceRow, Identity } from './checkpoint';
import { chunks } from './chunks';
import type {
  MigrationCurrencyMapping,
  MigrationCurrencyRequest,
  MigrationCurrencyResult,
} from './contract';
import { MigrationBatchChangedError, MigrationConflictError } from './errors';
import { distinctEvidence, persistMigrationEvidence } from './evidence-write';
import { getOwnedClient } from './fixture';
import type { FixtureGrant } from './fixture';
import { preflight } from './preflight';
import { snapshotCurrencyRequest } from './snapshot';
import { canonicalCurrencyHash, validateCurrencyBatch } from './validation';

const CURRENCY_MODEL = 'res.currency';

/**
 * Concrete, data-driven `res.currency` identity tracer. The target receives
 * only the exact supplied code and symbol; its generated BigInt identity is
 * mapped by source installation, model, and record ID. No resolver, company,
 * partner, rate, raw transaction, or arbitrary callback is exposed.
 */
export async function commitResCurrencyBatch(
  grant: FixtureGrant,
  submitted: MigrationCurrencyRequest,
): Promise<MigrationCurrencyResult> {
  const request = snapshotCurrencyRequest(submitted);
  await preflight(grant, request);
  validateCurrencyBatch(request.batch);
  const client = getOwnedClient(grant);
  const installation = request.source.installation;
  const scope = request.batch.scope;
  const contentHash = canonicalCurrencyHash(request.batch);

  return client.$transaction(async (raw) => {
    await raw.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installation}))`;
    await enforceMigrationVersions(raw, installation, request.source, scope);

    const scopeKey = { sourceInstallation: installation, scope };
    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findFirst({ where: checkpointKey });

    const mappings = await raw.migrationCurrencyMapping.findMany({
      where: { sourceInstallation: installation, sourceModel: CURRENCY_MODEL },
      select: {
        sourceInstallation: true,
        sourceModel: true,
        sourceRecordId: true,
        currencyId: true,
        currency: { select: { code: true, symbol: true } },
      },
    });
    const bySource = new Map(
      mappings
        .filter(
          (row) => row.sourceInstallation === installation && row.sourceModel === CURRENCY_MODEL,
        )
        .map((row) => [row.sourceRecordId, row]),
    );
    const mappedBefore = new Set(bySource.keys());

    const currencies = await raw.currency.findMany({ select: { id: true, code: true } });
    const currencyByCode = new Map(currencies.map((row) => [row.code, row.id]));
    const ownerByCurrency = new Map(mappings.map((row) => [row.currencyId, row.sourceRecordId]));

    const identities: Identity[] = request.batch.items.map((item) => ({
      sourceModel: item.model,
      sourceRecordId: item.recordId,
    }));
    const uniqueIdentities = [
      ...new Map(identities.map((identity) => [identityKey(identity), identity])).values(),
    ];

    const proposals = new Map<string, Map<string, { code: string; symbol: string }>>();
    const codesInBatch = new Map<string, Set<string>>();
    const newEvidence: EvidenceRow[] = [];
    request.batch.items.forEach((item) => {
      if (item.unresolvedSourceValue !== undefined) {
        newEvidence.push({
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          sourceValue: item.unresolvedSourceValue,
          scope,
        });
      }
      const proposal = JSON.stringify([item.sourceCode, item.sourceSymbol]);
      const variants = proposals.get(item.recordId) ?? new Map();
      variants.set(proposal, { code: item.sourceCode, symbol: item.sourceSymbol });
      proposals.set(item.recordId, variants);
      const owners = codesInBatch.get(item.sourceCode) ?? new Set<string>();
      owners.add(item.recordId);
      codesInBatch.set(item.sourceCode, owners);

      const codeOwner = currencyByCode.get(item.sourceCode);
      const collision = codeOwner !== undefined && ownerByCurrency.get(codeOwner) !== item.recordId;
      if (collision) {
        newEvidence.push({
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          sourceValue: item.sourceCode,
          sourceKind: 'currency-code',
          scope,
        });
      }
    });
    proposals.forEach((variants, recordId) => {
      if (variants.size > 1) {
        variants.forEach(({ code, symbol }) => {
          newEvidence.push({
            sourceModel: CURRENCY_MODEL,
            sourceRecordId: recordId,
            sourceValue: code,
            sourceKind: 'currency-code',
            scope,
          });
          newEvidence.push({
            sourceModel: CURRENCY_MODEL,
            sourceRecordId: recordId,
            sourceValue: symbol,
            sourceKind: 'currency-symbol',
            scope,
          });
        });
      }
    });
    codesInBatch.forEach((owners, code) => {
      if (owners.size > 1) {
        owners.forEach((recordId) =>
          newEvidence.push({
            sourceModel: CURRENCY_MODEL,
            sourceRecordId: recordId,
            sourceValue: code,
            sourceKind: 'currency-code',
            scope,
          }),
        );
      }
    });

    const evidence = distinctEvidence(newEvidence);
    const state = await discoverMigrationEvidence(
      raw,
      installation,
      scope,
      uniqueIdentities,
      evidence,
    );
    if (!state.blocked && checkpoint && checkpoint.contentHash !== contentHash) {
      throw new MigrationBatchChangedError('completed batch key replayed with different content');
    }
    await persistMigrationEvidence(raw, installation, evidence);
    if (state.blocked) {
      await invalidateMigrationCheckpoints(raw, installation, scope, state);
      return { mappings: [], checkpoint: null, blockedScopes: [scope] };
    }

    const result: MigrationCurrencyMapping[] = [];
    await request.batch.items.reduce(async (previous, item) => {
      await previous;
      if (item.expectedCurrencyId !== undefined && !mappedBefore.has(item.recordId)) {
        throw new MigrationConflictError('expected currency id has no existing mapping');
      }
      const existing = bySource.get(item.recordId);
      if (existing) {
        if (
          item.expectedCurrencyId !== undefined &&
          item.expectedCurrencyId !== existing.currencyId
        ) {
          throw new MigrationConflictError('legacy identity maps to a different currency row');
        }
        result.push({
          model: item.model,
          recordId: item.recordId,
          currencyId: existing.currencyId,
          created: false,
        });
        return;
      }
      const currency = await raw.currency.create({
        data: { code: item.sourceCode, symbol: item.sourceSymbol },
      });
      const mapping = await raw.migrationCurrencyMapping.create({
        data: {
          sourceInstallation: installation,
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          currencyId: currency.id,
        },
      });
      bySource.set(item.recordId, {
        ...mapping,
        currency: { code: currency.code, symbol: currency.symbol },
      });
      result.push({
        model: item.model,
        recordId: item.recordId,
        currencyId: currency.id,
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
          mappedCount: result.length,
        },
      });
      await Promise.all(
        chunks(uniqueIdentities).map((entries) =>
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
      mappings: result,
      checkpoint: { scope, batchKey: request.batch.batchKey },
      blockedScopes: [],
    };
  }, MIGRATION_TX_OPTIONS);
}
