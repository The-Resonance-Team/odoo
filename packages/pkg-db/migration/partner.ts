import {
  MIGRATION_TX_OPTIONS,
  discoverMigrationEvidence,
  enforceMigrationVersions,
  identityKey,
  invalidateMigrationCheckpoints,
} from './checkpoint';
import type { EvidenceRow, Identity } from './checkpoint';
import { chunks, lookupChunks } from './chunks';
import type {
  MigrationPartnerItem,
  MigrationPartnerMapping,
  MigrationPartnerRequest,
  MigrationPartnerResult,
} from './contract';
import { MigrationBatchChangedError, MigrationConflictError } from './errors';
import { distinctEvidence, persistMigrationEvidence } from './evidence-write';
import { getOwnedClient } from './fixture';
import type { FixtureGrant } from './fixture';
import {
  addPartnerEvidence,
  isRootContact,
  partnerHash,
  partnerSource,
  validatePartnerBatch,
} from './partner-input';
import { preflight } from './preflight';
import { snapshotPartnerRequest } from './snapshot-partner';

export const SELECT_PARTNER = {
  name: true,
  type: true,
  isCompany: true,
  active: true,
  companyId: true,
  parentId: true,
  commercialPartnerId: true,
  countryId: true,
  regionId: true,
  industryId: true,
  salespersonId: true,
} as const;

export type PartnerValues = {
  name: string | null;
  type: string | null;
  isCompany: boolean | null;
  active: boolean | null;
  companyId: bigint | null;
  parentId: bigint | null;
  commercialPartnerId: bigint | null;
  countryId: bigint | null;
  regionId: bigint | null;
  industryId: bigint | null;
  salespersonId: bigint | null;
};

function differs(item: MigrationPartnerItem, id: bigint, partner: PartnerValues): boolean {
  return (
    partner.name !== item.sourceName ||
    partner.type !== item.sourceType ||
    partner.isCompany !== item.sourceIsCompany ||
    partner.active !== item.sourceActive ||
    partner.companyId !== null ||
    partner.parentId !== null ||
    partner.commercialPartnerId !== id ||
    partner.countryId !== null ||
    partner.regionId !== null ||
    partner.industryId !== null ||
    partner.salespersonId !== null
  );
}

/** Fixture-only root-contact projection, not an Odoo importer or resolver. */
export async function commitResPartnerBatch(
  grant: FixtureGrant,
  submitted: MigrationPartnerRequest,
): Promise<MigrationPartnerResult> {
  const request = snapshotPartnerRequest(submitted);
  validatePartnerBatch(request.batch);
  await preflight(grant, request);
  const client = getOwnedClient(grant);
  const installation = request.source.installation;
  const scope = request.batch.scope;
  const contentHash = partnerHash(request.batch);

  return client.$transaction(async (raw) => {
    await raw.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installation}))`;
    await enforceMigrationVersions(raw, installation, request.source, scope);
    const scopeKey = { sourceInstallation: installation, scope };
    const checkpointKey = { ...scopeKey, batchKey: request.batch.batchKey };
    const checkpoint = await raw.migrationCheckpoint.findFirst({ where: checkpointKey });

    const recordIds = new Set(request.batch.items.map((item) => item.recordId));
    const bySource = new Map<string, { partnerId: bigint; partner: PartnerValues }>();
    await lookupChunks([...recordIds]).reduce(async (previous, values) => {
      await previous;
      const mappings = await raw.migrationPartnerMapping.findMany({
        where: {
          sourceInstallation: installation,
          sourceModel: 'res.partner',
          sourceRecordId: { in: values },
        },
        select: {
          sourceInstallation: true,
          sourceModel: true,
          sourceRecordId: true,
          partnerId: true,
          partner: { select: SELECT_PARTNER },
        },
      });
      mappings.forEach((row) => {
        if (
          row.sourceInstallation === installation &&
          row.sourceModel === 'res.partner' &&
          recordIds.has(row.sourceRecordId)
        ) {
          bySource.set(row.sourceRecordId, row);
        }
      });
    }, Promise.resolve());
    const mappedBefore = new Set(bySource.keys());
    const identities = [
      ...new Map(
        request.batch.items.map((item) => {
          const identity: Identity = { sourceModel: item.model, sourceRecordId: item.recordId };
          return [identityKey(identity), identity];
        }),
      ).values(),
    ];
    const proposals = new Map<string, { variants: Set<string>; items: MigrationPartnerItem[] }>();
    const newEvidence: EvidenceRow[] = [];
    request.batch.items.forEach((item) => {
      const key = identityKey({ sourceModel: item.model, sourceRecordId: item.recordId });
      const proposal = proposals.get(key) ?? { variants: new Set<string>(), items: [] };
      proposal.variants.add(partnerSource(item));
      proposal.items.push(item);
      proposals.set(key, proposal);
      const existing = item.model === 'res.partner' ? bySource.get(item.recordId) : undefined;
      if (
        !isRootContact(item) ||
        (existing && differs(item, existing.partnerId, existing.partner))
      ) {
        addPartnerEvidence(newEvidence, scope, item);
      }
    });
    proposals.forEach((proposal) => {
      if (proposal.variants.size > 1)
        proposal.items.forEach((item) => addPartnerEvidence(newEvidence, scope, item));
    });
    const evidence = distinctEvidence(newEvidence);
    const state = await discoverMigrationEvidence(raw, installation, scope, identities, evidence);
    request.batch.items.forEach((item) => {
      if (
        state.recordedIdentityKeys.has(
          identityKey({ sourceModel: item.model, sourceRecordId: item.recordId }),
        )
      ) {
        addPartnerEvidence(evidence, scope, item);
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

    const mappings: MigrationPartnerMapping[] = [];
    await request.batch.items.reduce(async (previous, item) => {
      await previous;
      if (item.expectedPartnerId !== undefined && !mappedBefore.has(item.recordId)) {
        throw new MigrationConflictError('expected partner id has no existing mapping');
      }
      const existing = bySource.get(item.recordId);
      if (existing) {
        if (item.expectedPartnerId !== undefined && item.expectedPartnerId !== existing.partnerId) {
          throw new MigrationConflictError('legacy identity maps to a different partner row');
        }
        mappings.push({
          model: item.model,
          recordId: item.recordId,
          partnerId: existing.partnerId,
          created: false,
        });
        return;
      }
      const partner = await raw.partner.create({
        data: {
          name: item.sourceName,
          type: item.sourceType,
          isCompany: item.sourceIsCompany,
          active: item.sourceActive,
          companyId: null,
          parentId: null,
          commercialPartnerId: null,
          countryId: null,
          regionId: null,
          industryId: null,
          salespersonId: null,
        },
      });
      const complete = await raw.partner.update({
        where: { id: partner.id },
        data: { commercialPartnerId: partner.id },
        select: SELECT_PARTNER,
      });
      await raw.migrationPartnerMapping.create({
        data: {
          sourceInstallation: installation,
          sourceModel: item.model,
          sourceRecordId: item.recordId,
          partnerId: partner.id,
        },
      });
      bySource.set(item.recordId, { partnerId: partner.id, partner: complete });
      mappings.push({
        model: item.model,
        recordId: item.recordId,
        partnerId: partner.id,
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
    return { mappings, checkpoint: { scope, batchKey: request.batch.batchKey }, blockedScopes: [] };
  }, MIGRATION_TX_OPTIONS);
}
