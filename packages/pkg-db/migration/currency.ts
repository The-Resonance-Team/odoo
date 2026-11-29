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
  MigrationCurrencyItem,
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
// Leave room for PostgreSQL index overhead; this is not an Odoo limit.
const MAX_FIXTURE_CODE_BYTES = 2_000;

function lookupChunks(values: readonly string[]): string[][] {
  const result: string[][] = [];
  let group: string[] = [];
  let bytes = 0;
  values.forEach((value) => {
    const size = Buffer.byteLength(JSON.stringify(value), 'utf8');
    if (group.length && (group.length === 500 || bytes + size > 64_000)) {
      result.push(group);
      group = [];
      bytes = 0;
    }
    group.push(value);
    bytes += size;
  });
  if (group.length) result.push(group);
  return result;
}

function addConflictEvidence(
  rows: EvidenceRow[],
  scope: string,
  item: MigrationCurrencyItem,
): void {
  const identity = { sourceModel: CURRENCY_MODEL, sourceRecordId: item.recordId, scope };
  rows.push(
    { ...identity, sourceKind: 'currency-code', sourceValue: item.sourceCode },
    { ...identity, sourceKind: 'currency-symbol', sourceValue: item.sourceSymbol },
    {
      ...identity,
      sourceKind: 'currency-conflict',
      sourceValue: JSON.stringify([item.sourceCode, item.sourceSymbol]),
    },
  );
}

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
    await raw.$executeRaw`SELECT pg_advisory_xact_lock(20261129, 50000)`;
    await enforceMigrationVersions(raw, installation, request.source, scope);

    const scopeKey = { sourceInstallation: installation, scope };
    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findFirst({ where: checkpointKey });

    const recordIds = new Set(request.batch.items.map((item) => item.recordId));
    const bySource = new Map<
      string,
      { currencyId: bigint; currency: { code: string; symbol: string } }
    >();
    await lookupChunks([...recordIds]).reduce(async (previous, values) => {
      await previous;
      const mappings = await raw.migrationCurrencyMapping.findMany({
        where: {
          sourceInstallation: installation,
          sourceModel: CURRENCY_MODEL,
          sourceRecordId: { in: values },
        },
        select: {
          sourceInstallation: true,
          sourceModel: true,
          sourceRecordId: true,
          currencyId: true,
          currency: { select: { code: true, symbol: true } },
        },
      });
      mappings.forEach((row) => {
        if (
          row.sourceInstallation === installation &&
          row.sourceModel === CURRENCY_MODEL &&
          recordIds.has(row.sourceRecordId)
        ) {
          bySource.set(row.sourceRecordId, row);
        }
      });
    }, Promise.resolve());
    const mappedBefore = new Set(bySource.keys());

    const codes = [...new Set(request.batch.items.map((item) => item.sourceCode))];
    const currencyByCode = new Map<string, bigint>();
    await lookupChunks(codes).reduce(async (previous, values) => {
      await previous;
      const currencies = await raw.currency.findMany({
        where: { code: { in: values } },
        select: { id: true, code: true },
      });
      currencies.forEach((row) => currencyByCode.set(row.code, row.id));
    }, Promise.resolve());

    const identities: Identity[] = request.batch.items.map((item) => ({
      sourceModel: item.model,
      sourceRecordId: item.recordId,
    }));
    const uniqueIdentities = [
      ...new Map(identities.map((identity) => [identityKey(identity), identity])).values(),
    ];

    const proposals = new Map<string, Map<string, MigrationCurrencyItem>>();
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
      variants.set(proposal, item);
      proposals.set(item.recordId, variants);
      const owners = codesInBatch.get(item.sourceCode) ?? new Set<string>();
      owners.add(item.recordId);
      codesInBatch.set(item.sourceCode, owners);

      const codeOwner = currencyByCode.get(item.sourceCode);
      const existing = bySource.get(item.recordId);
      const collision = codeOwner !== undefined && codeOwner !== existing?.currencyId;
      const changed =
        existing &&
        (existing.currency.code !== item.sourceCode ||
          existing.currency.symbol !== item.sourceSymbol);
      const blank = !existing && (item.sourceCode.trim() === '' || item.sourceSymbol.trim() === '');
      const tooWide =
        !existing && Buffer.byteLength(item.sourceCode, 'utf8') > MAX_FIXTURE_CODE_BYTES;
      if (collision || changed || blank || tooWide) addConflictEvidence(newEvidence, scope, item);
    });
    proposals.forEach((variants) => {
      if (variants.size > 1) {
        variants.forEach((item) => addConflictEvidence(newEvidence, scope, item));
      }
    });
    request.batch.items.forEach((item) => {
      if (
        !currencyByCode.has(item.sourceCode) &&
        (codesInBatch.get(item.sourceCode)?.size ?? 0) > 1
      ) {
        addConflictEvidence(newEvidence, scope, item);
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
    request.batch.items.forEach((item) => {
      if (
        state.recordedIdentityKeys.has(
          identityKey({ sourceModel: item.model, sourceRecordId: item.recordId }),
        )
      ) {
        addConflictEvidence(evidence, scope, item);
      }
    });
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
