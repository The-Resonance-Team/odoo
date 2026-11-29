import { createHash, randomUUID } from 'node:crypto';
import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { historyThrough, migrationSql } from './migration-history';
import { testDatabaseUrl } from './test-database';

test('the typed evidence migration preserves prior untyped evidence and checkpoints', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `typed_evidence_${randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}"`);
    const history = await Promise.all(
      historyThrough('20261129020000_analytic_plan_parent').map((name) => migrationSql(name)),
    );
    await client.query(history.join('\n'));
    await client.query(
      `INSERT INTO "MigrationUnresolvedReference"
       (source_installation, source_model, source_record_id, source_value, scope)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        'legacy-installation',
        'account.analytic.plan',
        'legacy-plan',
        'legacy-value',
        'legacy-scope',
      ],
    );
    const checkpoint = await client.query<{ id: string }>(
      `INSERT INTO "MigrationCheckpoint"
       (source_installation, scope, batch_key, source_version, addon_profile,
        script_version, content_hash, mapped_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      ['legacy-installation', 'legacy-scope', 'legacy-batch', '20.0', 'base', 'v1', 'hash', 1],
    );
    const checkpointId = checkpoint.rows[0]?.id;
    if (!checkpointId) throw new Error('checkpoint was not created');
    await client.query(
      `INSERT INTO "MigrationCheckpointIdentity"
       (checkpoint_id, source_installation, source_model, source_record_id)
       VALUES ($1, $2, $3, $4)`,
      [checkpointId, 'legacy-installation', 'account.analytic.plan', 'legacy-plan'],
    );

    await client.query(await migrationSql('20261129030000_typed_migration_evidence'));

    const old = await client.query<{ source_value: string; scope: string }>(
      'SELECT source_value, scope FROM "MigrationUnresolvedReference"',
    );
    expect(old.rows).toEqual([{ source_value: 'legacy-value', scope: 'legacy-scope' }]);
    const preservedCheckpoint = await client.query<{ batch_key: string }>(
      'SELECT batch_key FROM "MigrationCheckpoint" WHERE id = $1',
      [checkpointId],
    );
    expect(preservedCheckpoint.rows).toEqual([{ batch_key: 'legacy-batch' }]);
    const identity = await client.query<{ source_record_id: string }>(
      'SELECT source_record_id FROM "MigrationCheckpointIdentity" WHERE checkpoint_id = $1',
      [checkpointId],
    );
    expect(identity.rows).toEqual([{ source_record_id: 'legacy-plan' }]);
    const before = await client.query<{ count: string }>(
      'SELECT count(*) FROM "MigrationTypedEvidence"',
    );
    expect(before.rows[0]?.count).toBe('0');

    const longValue = Array.from({ length: 256 }, (_, index) =>
      createHash('sha256').update(`legacy-upgrade-${index}`).digest('hex'),
    ).join('');
    await client.query(
      `INSERT INTO "MigrationTypedEvidence"
       (source_installation, source_model, source_record_id, source_kind, source_value, scope)
       VALUES ($1, $2, $3, $4, $5, $6), ($1, $2, $3, $7, $5, $6)`,
      [
        'legacy-installation',
        'account.analytic.plan',
        'legacy-plan',
        'plan-root',
        longValue,
        'legacy-scope',
        'plan-parent',
      ],
    );
    const typed = await client.query<{
      source_kind: string;
      source_value: string;
    }>('SELECT source_kind, source_value FROM "MigrationTypedEvidence" ORDER BY source_kind');
    expect(typed.rows).toEqual([
      { source_kind: 'plan-parent', source_value: longValue },
      { source_kind: 'plan-root', source_value: longValue },
    ]);
  } finally {
    try {
      if (created) {
        await client.query('ROLLBACK');
        await client.query(`DROP SCHEMA "${schema}" CASCADE`);
      }
    } finally {
      await client.end();
    }
  }
}, 30_000);
