import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import {
  createEmptyMigrationFixture,
  getOwnedDetails,
  getOwnedEndpoint,
  stopMigrationFixture,
} from './fixture';
import type { FixtureGrant } from './fixture';
import { MigrationOwnershipError } from './errors';
import { verifyOwnedEndpoint } from './ownership';

const MIGRATIONS = new URL('../prisma/migrations/', import.meta.url);
const BEFORE = '20261129020000_analytic_plan_parent';
const AFTER = [
  '20261129030000_typed_migration_evidence',
  '20261129040000_wide_migration_keys',
] as const;

async function sqlFor(name: string): Promise<string> {
  return Bun.file(new URL(`${name}/migration.sql`, MIGRATIONS)).text();
}

/** Create only the fixed pre-evidence history and upgrade it on an owned fixture. */
export async function createLegacyEvidenceFixture(): Promise<FixtureGrant> {
  const grant = await createEmptyMigrationFixture();
  try {
    const names = readdirSync(fileURLToPath(MIGRATIONS), {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const cutoff = names.indexOf(BEFORE);
    if (
      cutoff !== 31 ||
      names.length !== cutoff + 1 + AFTER.length ||
      AFTER.some((name, index) => names[cutoff + 1 + index] !== name)
    ) {
      throw new Error('legacy fixture migration history changed');
    }
    const history = await Promise.all(names.slice(0, cutoff + 1).map(sqlFor));
    const upgrades = await Promise.all(AFTER.map(sqlFor));
    const details = getOwnedDetails(grant);
    await verifyOwnedEndpoint(details);
    const endpoint = getOwnedEndpoint(grant);
    const client = new Client({
      host: endpoint.host,
      port: endpoint.port,
      database: endpoint.database,
      user: 'postgres',
      password: endpoint.password,
    });
    try {
      await client.connect();
      const owned = await details.client.$queryRaw<
        Array<{ db: string; addr: string; port: number }>
      >`SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port`;
      const actual = await client.query<{
        db: string;
        addr: string;
        port: number;
      }>(
        'SELECT current_database() AS db, inet_server_addr()::text AS addr, inet_server_port() AS port',
      );
      if (
        owned.length !== 1 ||
        actual.rows.length !== 1 ||
        owned[0]?.db !== actual.rows[0]?.db ||
        owned[0]?.addr !== actual.rows[0]?.addr ||
        owned[0]?.port !== actual.rows[0]?.port
      ) {
        throw new MigrationOwnershipError('legacy fixture endpoint changed');
      }
      await verifyOwnedEndpoint(details);
      await client.query(history.join('\n'));
      await verifyOwnedEndpoint(details);
      await client.query(
        `INSERT INTO "MigrationUnresolvedReference"
         (source_installation, source_model, source_record_id, source_value, scope)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          'legacy-upgrade',
          'account.analytic.plan',
          'legacy-plan',
          'legacy-value',
          'legacy-upgrade-scope',
        ],
      );
      await verifyOwnedEndpoint(details);
      const checkpoint = await client.query<{ id: string }>(
        `INSERT INTO "MigrationCheckpoint"
         (source_installation, scope, batch_key, source_version, addon_profile,
          script_version, content_hash, mapped_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          'legacy-upgrade',
          'legacy-upgrade-scope',
          'legacy-upgrade-batch',
          '20.0',
          'base',
          'tracer-1',
          'synthetic',
          1,
        ],
      );
      const checkpointId = checkpoint.rows[0]?.id;
      if (!checkpointId) throw new Error('legacy fixture checkpoint was not created');
      await verifyOwnedEndpoint(details);
      await client.query(
        `INSERT INTO "MigrationCheckpointIdentity"
         (checkpoint_id, source_installation, source_model, source_record_id)
         VALUES ($1, $2, $3, $4)`,
        [checkpointId, 'legacy-upgrade', 'account.analytic.plan', 'legacy-plan'],
      );
      await verifyOwnedEndpoint(details);
      await client.query(upgrades.join('\n'));
    } finally {
      await client.end();
    }
    return grant;
  } catch (error) {
    await stopMigrationFixture(grant);
    throw error;
  }
}
