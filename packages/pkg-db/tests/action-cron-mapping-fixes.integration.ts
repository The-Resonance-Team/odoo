import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

const correction = '20261128250000_action_cron_mapping_fixes';

async function applyCorrection(client: Client) {
  const sql = await Bun.file(
    new URL(`../prisma/migrations/${correction}/migration.sql`, import.meta.url),
  ).text();
  await client.query(sql);
}

async function snapshot(client: Client, table: string) {
  return (
    await client.query(
      `SELECT to_jsonb(record) AS value FROM "${table}" AS record ORDER BY to_jsonb(record)::text`,
    )
  ).rows;
}

async function constraints(client: Client) {
  return (
    await client.query<{
      table_name: string;
      conname: string;
      definition: string;
    }>(`
    SELECT conrelid::regclass::text AS table_name, conname,
      pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
    ORDER BY conrelid::regclass::text, conname
  `)
  ).rows;
}

async function rejectSql(client: Client, sql: string, code: string, values: unknown[] = []) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql, values)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
}

test('action and cron mapping corrections preserve populated upgrade data', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `action_cron_fix_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await client.query(`
      CREATE TABLE "ActionWindow" (
        action_id BIGINT PRIMARY KEY,
        record_id INTEGER
      );
      CREATE TABLE "ActionWindowView" (
        id BIGSERIAL PRIMARY KEY,
        action_id BIGINT NOT NULL REFERENCES "ActionWindow"(action_id) ON DELETE CASCADE,
        view_mode TEXT NOT NULL,
        UNIQUE (action_id, view_mode)
      );
      CREATE TABLE "ActionServer" (action_id BIGINT PRIMARY KEY);
      CREATE TABLE "CronJob" (
        id BIGSERIAL PRIMARY KEY,
        server_action_id BIGINT NOT NULL REFERENCES "ActionServer"(action_id) ON DELETE RESTRICT,
        name TEXT NOT NULL,
        interval_number INTEGER NOT NULL CHECK (interval_number > 0)
      );
      CREATE UNIQUE INDEX "CronJob_server_action_id_key"
        ON "CronJob" (server_action_id);
      CREATE TABLE "CronTrigger" (
        id BIGSERIAL PRIMARY KEY,
        cron_id BIGINT NOT NULL REFERENCES "CronJob"(id) ON DELETE CASCADE
      );
      CREATE TABLE "CronProgress" (
        id BIGSERIAL PRIMARY KEY,
        cron_id BIGINT NOT NULL REFERENCES "CronJob"(id) ON DELETE CASCADE,
        done INTEGER
      );

      INSERT INTO "ActionWindow" (action_id, record_id)
      VALUES (1, NULL), (2, -2147483648), (3, 2147483647);
      INSERT INTO "ActionWindowView" (action_id, view_mode)
      VALUES (1, 'list');
      INSERT INTO "ActionServer" (action_id) VALUES (1);
      INSERT INTO "CronJob" (server_action_id, name, interval_number)
      VALUES (1, 'Daily', 1);
      INSERT INTO "CronTrigger" (cron_id) VALUES (1);
      INSERT INTO "CronProgress" (cron_id, done) VALUES (1, 1);
    `);

    const tables = [
      'ActionWindow',
      'ActionWindowView',
      'ActionServer',
      'CronJob',
      'CronTrigger',
      'CronProgress',
    ];
    const beforeRows = await Promise.all(tables.map((table) => snapshot(client, table)));
    const beforeConstraints = await constraints(client);

    await applyCorrection(client);

    expect(await Promise.all(tables.map((table) => snapshot(client, table)))).toEqual(beforeRows);
    const droppedNotNull = new Set([
      'ActionWindowView_action_id_not_null',
      'CronJob_name_not_null',
    ]);
    expect(await constraints(client)).toEqual(
      beforeConstraints.filter(({ conname }) => !droppedNotNull.has(conname)),
    );
    expect(
      (
        await client.query(`
        SELECT table_name, column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND ((table_name = 'ActionWindow' AND column_name = 'record_id')
            OR (table_name = 'ActionWindowView' AND column_name = 'action_id')
            OR (table_name = 'CronJob' AND column_name = 'name'))
        ORDER BY table_name
      `)
      ).rows,
    ).toEqual([
      {
        table_name: 'ActionWindow',
        column_name: 'record_id',
        data_type: 'bigint',
        is_nullable: 'YES',
      },
      {
        table_name: 'ActionWindowView',
        column_name: 'action_id',
        data_type: 'bigint',
        is_nullable: 'YES',
      },
      {
        table_name: 'CronJob',
        column_name: 'name',
        data_type: 'text',
        is_nullable: 'YES',
      },
    ]);
    expect(
      (
        await client.query(`
        SELECT c.relname AS indexname, i.indisunique
        FROM pg_index i
        JOIN pg_class c ON c.oid = i.indexrelid
        WHERE c.relnamespace = current_schema()::regnamespace
          AND c.relname IN ('CronJob_server_action_id_key', 'CronJob_server_action_id_idx')
        ORDER BY c.relname
      `)
      ).rows,
    ).toEqual([{ indexname: 'CronJob_server_action_id_idx', indisunique: false }]);

    await client.query('BEGIN');
    await client.query('INSERT INTO "ActionWindow" (action_id, record_id) VALUES (4, $1::bigint)', [
      '9007199254740993',
    ]);
    expect(
      (
        await client.query(
          'SELECT record_id::text AS record_id FROM "ActionWindow" WHERE action_id = 4',
        )
      ).rows,
    ).toEqual([{ record_id: '9007199254740993' }]);
    await client.query('INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (NULL, $1)', [
      'form',
    ]);
    await client.query(
      'INSERT INTO "CronJob" (server_action_id, name, interval_number) VALUES (1, NULL, 2)',
    );
    expect(
      (
        await client.query(
          'SELECT count(*)::int AS count FROM "CronJob" WHERE server_action_id = 1',
        )
      ).rows,
    ).toEqual([{ count: 2 }]);

    await rejectSql(
      client,
      'INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (1, $1)',
      '23505',
      ['list'],
    );
    await rejectSql(
      client,
      'INSERT INTO "ActionWindowView" (action_id, view_mode) VALUES (999, $1)',
      '23503',
      ['form'],
    );
    await rejectSql(
      client,
      'INSERT INTO "CronJob" (server_action_id, name, interval_number) VALUES (1, $1, 0)',
      '23514',
      ['invalid'],
    );
    await client.query('SAVEPOINT restricted_delete');
    await expect(client.query('DELETE FROM "ActionServer" WHERE action_id = 1')).rejects.toThrow(
      'RESTRICT',
    );
    await client.query('ROLLBACK TO SAVEPOINT restricted_delete');
    await client.query('RELEASE SAVEPOINT restricted_delete');
    await client.query('ROLLBACK');
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
});
