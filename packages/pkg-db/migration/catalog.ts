/** Named catalog reads and drift check on an owned fixture; no raw SQL exposed. */

import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dockerEnv, run } from './fixture-docker';
import { getOwnedClient, getOwnedDetails, getOwnedEndpoint, type FixtureGrant } from './fixture';
import { verifyOwnedEndpoint } from './ownership';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));

export interface MigrationCatalog {
  planCount(): Promise<number>;
  mappingCount(recordId?: string): Promise<number>;
  checkpointCount(batchKey?: string): Promise<number>;
  unresolvedCount(scope?: string): Promise<number>;
  descriptorCount(): Promise<number>;
  mappingFor(installation: string, recordId: string): Promise<{ planId: bigint } | null>;
  planFor(id: bigint): Promise<{ name: unknown } | null>;
  checkpointFor(batchKey: string): Promise<{ scriptVersion: string } | null>;
  evidenceFor(scope: string): Promise<Array<{ sourceValue: string }>>;
  appliedMigrations(): Promise<string[]>;
  databaseName(): Promise<string>;
  probeForeignKey(): Promise<string>;
  foreignKeyContract(): Promise<{
    targetTable: string;
    onDelete: string;
  } | null>;
  blockedScopesFor(
    installation: string,
    model: string,
    recordId: string,
  ): Promise<readonly string[]>;
}

export function readMigrationCatalog(grant: FixtureGrant): MigrationCatalog {
  const db = getOwnedClient(grant);
  // Every named operation revalidates the live creator-owned endpoint before
  // touching the catalog, including shadow database creation in drift checks.
  const guard = async (): Promise<void> => {
    await verifyOwnedEndpoint(getOwnedDetails(grant));
  };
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
      return db.migrationUnresolvedReference.count({
        where: scope ? { scope } : {},
      });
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
        select: { name: true },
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
      return db.migrationUnresolvedReference.findMany({
        where: { scope },
        select: { sourceValue: true },
      });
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
      const rows = await db.$queryRaw<Array<{ target_table: string; on_delete: string }>>`
        SELECT ccu.table_name AS target_table, rc.delete_rule AS on_delete
        FROM pg_constraint pc
        JOIN pg_class c ON c.oid = pc.conrelid
        JOIN information_schema.referential_constraints rc
          ON rc.constraint_name = pc.conname
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = pc.conname
        WHERE c.relname = 'MigrationSourceMapping' AND pc.contype = 'f'
      `;
      const row = rows[0];
      if (!row) return null;
      return { targetTable: row.target_table, onDelete: row.on_delete };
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
  };
}

/** Run the schema drift check against the owned fixture; no secrets returned. */
export async function checkMigrationDrift(
  grant: FixtureGrant,
): Promise<{ status: number | null; output: string }> {
  await verifyOwnedEndpoint(getOwnedDetails(grant));
  const endpoint = getOwnedEndpoint(grant);
  const shadow = `odoo_shadow_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const admin = new SQL({
    hostname: endpoint.host,
    port: endpoint.port,
    username: 'postgres',
    password: endpoint.password,
    database: 'postgres',
  });
  await admin.unsafe(`CREATE DATABASE ${shadow}`);
  await admin.close();
  const url = `postgresql://postgres:${endpoint.password}@${endpoint.host}:${endpoint.port}/${endpoint.database}`;
  const shadowUrl = `postgresql://postgres:${endpoint.password}@${endpoint.host}:${endpoint.port}/${shadow}`;
  const result = run(
    'bunx',
    [
      '--bun',
      'prisma',
      'migrate',
      'diff',
      '--from-migrations',
      'prisma/migrations',
      '--to-schema',
      'prisma',
      '--exit-code',
    ],
    { ...dockerEnv(), DATABASE_URL: url, SHADOW_DATABASE_URL: shadowUrl },
    PACKAGE_ROOT,
  );
  return {
    status: result.status,
    output: result.stdout.replaceAll(url, '[redacted-url]').replaceAll(shadowUrl, '[redacted-url]'),
  };
}
