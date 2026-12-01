import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

const beforeFix = [
  '20261128063000_init',
  '20261128070000_foundation',
  '20261128120000_partner_classification',
  '20261128130000_snake_case',
  '20261128140000_base_locale_banking',
  '20261128150000_base_role_metadata',
  '20261128160000_units_of_measure',
  '20261128170000_product_catalog',
  '20261128180000_base_technical_metadata',
  '20261128190000_attachments_product_documents',
  '20261128200000_base_access_rules',
];
const fix = '20261128210000_source_mapping_fixes';

async function migrationSql(...names: string[]) {
  const statements = await Promise.all(
    names.map((name) => {
      const path = new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url);
      return Bun.file(path).text();
    }),
  );
  return statements.join('\n');
}

async function withSchema<T>(prefix: string, run: (client: Client, schema: string) => Promise<T>) {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await client.query(await migrationSql(...beforeFix));
    return await run(client, schema);
  } finally {
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
}

async function seedMetadata(client: Client) {
  await client.query(`
    INSERT INTO "UnitOfMeasure" (id, name, relative_factor)
    VALUES (1001, '{"en_US":"Unit"}', 1);
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
    VALUES (1001, '{"en_US":"Product"}', 'product.template', 'id');
    INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count)
    VALUES (1001, '{"en_US":"Product"}', 'consu', 'no', 1001, 1);
    INSERT INTO "ProductAttribute" (id, name, create_variant, display_type)
    VALUES (1001, '{"en_US":"Size"}', 'always', 'radio');
    INSERT INTO "ProductAttributeValue" (id, attribute_id, name)
    VALUES (1001, 1001, '{"en_US":"Large"}');
    INSERT INTO "ProductTemplateAttributeLine" (id, template_id, attribute_id)
    VALUES (1001, 1001, 1001);
    INSERT INTO "ProductTemplateAttributeValue" (id, value_id, line_id)
    VALUES (1001, 1001, 1001);
    INSERT INTO "ProductAttributeCustomValue" (id, attribute_value_id, "customValue")
    VALUES (1001, 1001, 'preserve me');
  `);
}

async function applyFix(client: Client) {
  await client.query(
    await Bun.file(new URL(`../prisma/migrations/${fix}/migration.sql`, import.meta.url)).text(),
  );
}

test('valid JSON strings and SQL NULL migrate without value or type ambiguity', async () => {
  await withSchema('source_fix_valid', async (client) => {
    await seedMetadata(client);
    const validNotes = [
      [1001, 'html', '<p>exact HTML</p>'],
      [1002, 'object-looking string', '{"keep":true}'],
      [1003, 'number-looking string', '12.50'],
      [1004, 'null-looking string', 'null'],
    ] as const;
    await Promise.all(
      validNotes.map(([id, name, note]) =>
        client.query(
          'INSERT INTO "AccessRule" (id, name, model_id, operation, note) VALUES ($1, $2, 1001, $3, $4::jsonb)',
          [id, name, 'r', JSON.stringify(note)],
        ),
      ),
    );
    await client.query(
      'INSERT INTO "AccessRule" (id, name, model_id, operation, note) VALUES (1005, $1, 1001, $2, NULL)',
      ['sql null', 'r'],
    );
    await applyFix(client);
    expect(
      (await client.query('SELECT custom_value FROM "ProductAttributeCustomValue"')).rows,
    ).toEqual([{ custom_value: 'preserve me' }]);
    const notes = await client.query<{ id: string; note: string | null }>(
      'SELECT id, note FROM "AccessRule" ORDER BY id',
    );
    expect(notes.rows).toEqual([
      { id: '1001', note: '<p>exact HTML</p>' },
      { id: '1002', note: '{"keep":true}' },
      { id: '1003', note: '12.50' },
      { id: '1004', note: 'null' },
      { id: '1005', note: null },
    ]);
    const columns = await client.query(`
      SELECT table_name, column_name, data_type FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'AccessRule' AND column_name IN ('note', 'note_jsonb'))
          OR (table_name = 'ProductAttributeCustomValue' AND column_name IN ('customValue', 'custom_value')))
      ORDER BY table_name, column_name
    `);
    expect(columns.rows).toEqual([
      { table_name: 'AccessRule', column_name: 'note', data_type: 'text' },
      {
        table_name: 'ProductAttributeCustomValue',
        column_name: 'custom_value',
        data_type: 'text',
      },
    ]);
  });
});

test.each([
  ['json null', 'null'],
  ['object', '{"keep":true}'],
  ['array', '["keep"]'],
  ['number', '12.50'],
  ['boolean', 'true'],
])('preflight rejects %s and rolls back every note, column, and row', async (_label, json) => {
  await withSchema('source_fix_reject', async (client) => {
    await seedMetadata(client);
    await client.query(
      'INSERT INTO "AccessRule" (id, name, model_id, operation, note) VALUES ($1, $2, 1001, $3, $4::jsonb)',
      [1001, 'valid string', 'r', JSON.stringify('keep this')],
    );
    await client.query(
      'INSERT INTO "AccessRule" (id, name, model_id, operation, note) VALUES ($1, $2, 1001, $3, $4::jsonb)',
      [1002, 'invalid', 'r', json],
    );
    const beforeNotes = await client.query('SELECT id, note FROM "AccessRule" ORDER BY id');
    const beforeCustom = await client.query('SELECT * FROM "ProductAttributeCustomValue"');
    await expect(applyFix(client)).rejects.toMatchObject({ code: '22023' });
    await client.query('ROLLBACK');
    expect(await client.query('SELECT id, note FROM "AccessRule" ORDER BY id')).toEqual(
      beforeNotes,
    );
    expect(await client.query('SELECT * FROM "ProductAttributeCustomValue"')).toEqual(beforeCustom);
    const columns = await client.query(`
      SELECT table_name, column_name, data_type FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'AccessRule' AND column_name IN ('note', 'note_jsonb'))
          OR (table_name = 'ProductAttributeCustomValue' AND column_name IN ('customValue', 'custom_value')))
      ORDER BY table_name, column_name
    `);
    expect(columns.rows).toEqual([
      { table_name: 'AccessRule', column_name: 'note', data_type: 'jsonb' },
      {
        table_name: 'ProductAttributeCustomValue',
        column_name: 'customValue',
        data_type: 'text',
      },
    ]);
  });
});

test('a concurrent non-string insert is seen after the migration waits for its lock', async () => {
  await withSchema('source_fix_race', async (client, schema) => {
    await seedMetadata(client);
    const connectionString = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
    const writer = new Client({ connectionString });
    const observer = new Client({ connectionString });
    await writer.connect();
    await observer.connect();
    let migration: Promise<unknown> | undefined;
    try {
      await writer.query(`SET search_path TO "${schema}", public`);
      await writer.query('BEGIN');
      await writer.query(
        'INSERT INTO "AccessRule" (id, name, model_id, operation, note) VALUES ($1, $2, 1001, $3, $4::jsonb)',
        [1001, 'concurrent invalid', 'r', '{"keep":true}'],
      );
      const backend = await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const pid = backend.rows[0]?.pid;
      if (pid === undefined) throw new Error('Missing migration backend PID');
      const sql = await Bun.file(
        new URL(`../prisma/migrations/${fix}/migration.sql`, import.meta.url),
      ).text();
      migration = client.query(sql).then(
        () => undefined,
        (error: unknown) => error,
      );

      const waitForLock = async (attempts: number): Promise<boolean> => {
        if (attempts === 0) return false;
        const activity = await observer.query<{
          wait_event_type: string | null;
        }>('SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1', [pid]);
        if (activity.rows[0]?.wait_event_type === 'Lock') return true;
        await Bun.sleep(10);
        return waitForLock(attempts - 1);
      };
      const waitedForLock = await waitForLock(200);
      await writer.query('COMMIT');
      const error = await migration;
      expect(waitedForLock).toBe(true);
      expect(error).toMatchObject({ code: '22023' });
      await client.query('ROLLBACK');

      const notes = await client.query(
        'SELECT id, note, jsonb_typeof(note) AS type FROM "AccessRule" ORDER BY id',
      );
      expect(notes.rows).toEqual([{ id: '1001', note: { keep: true }, type: 'object' }]);
      const columns = await client.query(`
        SELECT table_name, column_name, data_type FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND ((table_name = 'AccessRule' AND column_name IN ('note', 'note_jsonb'))
            OR (table_name = 'ProductAttributeCustomValue' AND column_name IN ('customValue', 'custom_value')))
        ORDER BY table_name, column_name
      `);
      expect(columns.rows).toEqual([
        { table_name: 'AccessRule', column_name: 'note', data_type: 'jsonb' },
        {
          table_name: 'ProductAttributeCustomValue',
          column_name: 'customValue',
          data_type: 'text',
        },
      ]);
    } finally {
      await writer.query('ROLLBACK').catch(() => undefined);
      await migration;
      await writer.end();
      await observer.end();
    }
  });
});

test('source mapping fixes are safe on fresh and empty upgraded schemas', async () => {
  await withSchema('source_fix_empty', async (client) => {
    await applyFix(client);
    expect((await client.query('SELECT * FROM "AccessRule"')).rows).toEqual([]);
    expect((await client.query('SELECT * FROM "ProductAttributeCustomValue"')).rows).toEqual([]);
    const columns = await client.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'AccessRule' AND column_name = 'note')
          OR (table_name = 'ProductAttributeCustomValue' AND column_name = 'custom_value'))
    `);
    expect(columns.rows).toHaveLength(2);
  });
});
