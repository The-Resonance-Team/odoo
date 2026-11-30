/** Named catalog reads on an owned fixture; no raw SQL exposed. */

import { randomUUID } from 'node:crypto';
import { countEvidence, readEvidenceDetails } from './evidence-catalog';
import type { EvidenceDetail } from './evidence-catalog';
import { getOwnedClient, getOwnedDetails } from './fixture';
import type { FixtureGrant } from './fixture';
import { verifyOwnedEndpoint } from './ownership';
import { currencyCatalog } from './currency-catalog';
import { partnerCatalog } from './partner-catalog';
import type { PartnerCatalog } from './partner-catalog';

export interface MigrationCatalog extends PartnerCatalog {
  planCount(): Promise<number>;
  mappingCount(recordId?: string): Promise<number>;
  checkpointCount(batchKey?: string): Promise<number>;
  unresolvedCount(scope?: string): Promise<number>;
  descriptorCount(): Promise<number>;
  mappingFor(installation: string, recordId: string): Promise<{ planId: bigint } | null>;
  planFor(id: bigint): Promise<{ name: unknown; parentId: bigint | null } | null>;
  checkpointFor(batchKey: string): Promise<{ scriptVersion: string } | null>;
  evidenceFor(scope: string): Promise<Array<{ sourceValue: string }>>;
  evidenceDetailsFor(scope: string): Promise<EvidenceDetail[]>;
  appliedMigrations(): Promise<string[]>;
  databaseName(): Promise<string>;
  probeForeignKey(): Promise<string>;
  foreignKeyContract(): Promise<{
    targetTable: string;
    onDelete: string;
  } | null>;
  probePlanParentForeignKey(): Promise<string>;
  planHierarchyContract(): Promise<{
    targetTable: string;
    onDelete: string;
  } | null>;
  blockedScopesFor(
    installation: string,
    model: string,
    recordId: string,
  ): Promise<readonly string[]>;
  accountCount(): Promise<number>;
  accountMappingCount(recordId?: string): Promise<number>;
  accountMappingFor(
    installation: string,
    recordId: string,
  ): Promise<{ accountId: bigint; planId: bigint } | null>;
  accountFor(id: bigint): Promise<{
    name: unknown;
    planId: bigint;
    companyId: bigint | null;
  } | null>;
  checkpointDependenciesFor(
    installation: string,
    scope: string,
    batchKey: string,
  ): Promise<readonly { sourceModel: string; sourceRecordId: string }[]>;
  accountRelationContract(): Promise<{
    mappingTarget: string;
    mappingOnDelete: string;
    planTarget: string;
    planOnDelete: string;
  } | null>;
  currencyMappingFor(
    installation: string,
    recordId: string,
  ): Promise<{ currencyId: bigint } | null>;
  currencyFor(id: bigint): Promise<{ code: string; symbol: string } | null>;
  currencyRelationContract(): Promise<{
    mappingTarget: string;
    mappingOnDelete: string;
  } | null>;
}

export function readMigrationCatalog(grant: FixtureGrant): MigrationCatalog {
  const db = getOwnedClient(grant);
  // Every named operation revalidates the live creator-owned endpoint before
  // touching the catalog, including shadow database creation in drift checks.
  const guard = async (): Promise<void> => {
    await verifyOwnedEndpoint(getOwnedDetails(grant));
  };
  const fkRules = async (sourceTable: string) =>
    db.$queryRaw<Array<{ source_table: string; target_table: string; on_delete: string }>>`
      SELECT c.relname AS source_table, ccu.table_name AS target_table, rc.delete_rule AS on_delete
      FROM pg_constraint pc
      JOIN pg_class c ON c.oid = pc.conrelid
      JOIN information_schema.referential_constraints rc ON rc.constraint_name = pc.conname
      JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = pc.conname
      WHERE c.relname = ${sourceTable} AND pc.contype = 'f'
    `;
  return {
    async planCount() {
      await guard();
      return db.analyticPlan.count();
    },
    async mappingCount(recordId) {
      await guard();
      return db.migrationSourceMapping.count({
        where: recordId ? { sourceRecordId: recordId } : {},
      });
    },
    async checkpointCount(batchKey) {
      await guard();
      return db.migrationCheckpoint.count({
        where: batchKey ? { batchKey } : {},
      });
    },
    async unresolvedCount(scope) {
      await guard();
      return countEvidence(db, scope);
    },
    async descriptorCount() {
      await guard();
      return db.migrationRunDescriptor.count();
    },
    async mappingFor(installation, recordId) {
      await guard();
      return db.migrationSourceMapping.findFirst({
        where: { sourceInstallation: installation, sourceRecordId: recordId },
        select: { planId: true },
      });
    },
    async planFor(id) {
      await guard();
      return db.analyticPlan.findUnique({
        where: { id },
        select: { name: true, parentId: true },
      });
    },
    async checkpointFor(batchKey) {
      await guard();
      return db.migrationCheckpoint.findFirst({
        where: { batchKey },
        select: { scriptVersion: true },
      });
    },
    async evidenceFor(scope) {
      await guard();
      return (await readEvidenceDetails(db, scope)).map(({ sourceValue }) => ({
        sourceValue,
      }));
    },
    async evidenceDetailsFor(scope) {
      await guard();
      return readEvidenceDetails(db, scope);
    },
    async appliedMigrations() {
      await guard();
      const rows = await db.$queryRaw<Array<{ migration_name: string }>>`
        SELECT migration_name FROM _prisma_migrations
      `;
      return rows.map((row) => row.migration_name);
    },
    async databaseName() {
      await guard();
      const rows = await db.$queryRaw<Array<{ name: string }>>`
        SELECT current_database() AS name
      `;
      return rows[0]?.name ?? '';
    },
    async probeForeignKey() {
      await guard();
      let code = 'none';
      try {
        await db.$transaction(async (tx) => {
          try {
            await tx.migrationSourceMapping.create({
              data: {
                sourceInstallation: `fk-probe-${randomUUID()}`,
                sourceModel: 'account.analytic.plan',
                sourceRecordId: 'missing-plan-probe',
                planId: 9_999_999_999n,
              },
            });
          } catch (error) {
            code = (error as { code?: string }).code ?? 'unknown';
          }
          // Always roll back, even if the constraint has regressed.
          throw new Error('probe rollback');
        });
      } catch {
        // Expected rollback.
      }
      return code;
    },
    async foreignKeyContract() {
      await guard();
      const row = (await fkRules('MigrationSourceMapping'))[0];
      return row ? { targetTable: row.target_table, onDelete: row.on_delete } : null;
    },
    async planHierarchyContract() {
      await guard();
      const row = (await fkRules('AnalyticPlan')).find(
        (candidate) => candidate.target_table === 'AnalyticPlan',
      );
      return row ? { targetTable: row.target_table, onDelete: row.on_delete } : null;
    },
    async probePlanParentForeignKey() {
      await guard();
      let code = 'none';
      try {
        await db.$transaction(async (tx) => {
          try {
            await tx.analyticPlan.create({
              data: { name: { en_US: 'FK probe' }, parentId: 9_999_999_999n },
            });
          } catch (error) {
            code = (error as { code?: string }).code ?? 'unknown';
          }
          throw new Error('probe rollback');
        });
      } catch {
        // Always roll back, even if the FK has regressed.
      }
      return code;
    },
    async blockedScopesFor(installation, model, recordId) {
      await guard();
      const rows = await db.migrationBlockedScope.findMany({
        where: {
          sourceInstallation: installation,
          sourceModel: model,
          sourceRecordId: recordId,
        },
        select: { scope: true },
      });
      return rows.map((row) => row.scope).sort();
    },
    async accountCount() {
      await guard();
      return db.analyticAccount.count();
    },
    async accountMappingCount(recordId) {
      await guard();
      return db.migrationAccountMapping.count({
        where: recordId ? { sourceRecordId: recordId } : {},
      });
    },
    async accountMappingFor(installation, recordId) {
      await guard();
      const row = await db.migrationAccountMapping.findFirst({
        where: { sourceInstallation: installation, sourceRecordId: recordId },
        select: { accountId: true },
      });
      if (!row) return null;
      const account = await db.analyticAccount.findUnique({
        where: { id: row.accountId },
        select: { planId: true },
      });
      return account ? { accountId: row.accountId, planId: account.planId } : null;
    },
    async accountFor(id) {
      await guard();
      return db.analyticAccount.findUnique({
        where: { id },
        select: { name: true, planId: true, companyId: true },
      });
    },
    async checkpointDependenciesFor(installation, scope, batchKey) {
      await guard();
      const checkpoint = await db.migrationCheckpoint.findFirst({
        where: { sourceInstallation: installation, scope, batchKey },
        select: { id: true },
      });
      if (!checkpoint) return [];
      const rows = await db.migrationCheckpointIdentity.findMany({
        where: { checkpointId: checkpoint.id },
        select: { sourceModel: true, sourceRecordId: true },
      });
      return rows.map((row) => ({
        sourceModel: row.sourceModel,
        sourceRecordId: row.sourceRecordId,
      }));
    },
    async accountRelationContract() {
      await guard();
      const rows = [
        ...(await fkRules('MigrationAccountMapping')),
        ...(await fkRules('AnalyticAccount')),
      ];
      const mapping = rows.find(
        (row) =>
          row.source_table === 'MigrationAccountMapping' && row.target_table === 'AnalyticAccount',
      );
      const plan = rows.find(
        (row) => row.source_table === 'AnalyticAccount' && row.target_table === 'AnalyticPlan',
      );
      if (!mapping || !plan) return null;
      return {
        mappingTarget: mapping.target_table,
        mappingOnDelete: mapping.on_delete,
        planTarget: plan.target_table,
        planOnDelete: plan.on_delete,
      };
    },
    ...currencyCatalog(db, guard, fkRules),
    ...partnerCatalog(db, guard, fkRules),
  };
}
