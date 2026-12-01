import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

const history = [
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
  '20261128210000_source_mapping_fixes',
  '20261128220000_base_sequences_product_extensions',
  '20261128230000_base_actions',
  '20261128240000_base_cron',
  '20261128250000_action_cron_mapping_fixes',
  '20261128260000_base_ui_report_filter_export',
  '20261128270000_base_embedded_actions_defaults',
  '20261128280000_base_mail_foundation',
  '20261128290000_base_mail_notification_activity',
  '20261128300000_mail_activity_checkpoint_repair',
  '20261128310000_base_sales_team',
  '20261128320000_sales_team_tag_unique_constraint',
  '20261128330000_base_utm',
];
const migration = '20261128340000_utm_semantic_join_columns';

async function migrationSql(name: string) {
  return Bun.file(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url)).text();
}

async function applyHistory(client: Client, index = 0): Promise<void> {
  if (index === history.length) return;
  await client.query(await migrationSql(history[index] ?? ''));
  await applyHistory(client, index + 1);
}

async function withSchema(prefix: string, run: (client: Client) => Promise<void>) {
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
    await applyHistory(client);
    await run(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
}

async function pairs(client: Client, from: string, to: string) {
  return (
    await client.query(`
      SELECT r.${from}::text AS campaign_id, r.${to}::text AS tag_id
      FROM "UtmTagRel" r ORDER BY r.${from}, r.${to}
    `)
  ).rows;
}

async function snapshot(client: Client) {
  return (
    await client.query(`
      SELECT * FROM (
        SELECT 'UtmTagRel' AS table_name, to_jsonb(record)::text AS value FROM "UtmTagRel" AS record
        UNION ALL SELECT 'UtmCampaign', to_jsonb(record)::text FROM "UtmCampaign" AS record
        UNION ALL SELECT 'UtmTag', to_jsonb(record)::text FROM "UtmTag" AS record
        UNION ALL SELECT 'User', to_jsonb(record)::text FROM "User" AS record
        UNION ALL SELECT 'SalesTeam', to_jsonb(record)::text FROM "SalesTeam" AS record
        UNION ALL SELECT 'CrmTag', to_jsonb(record)::text FROM "CrmTag" AS record
        UNION ALL SELECT 'MailMessage', to_jsonb(record)::text FROM "MailMessage" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
      ) AS result ORDER BY table_name, value
    `)
  ).rows;
}

async function seedBase(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) VALUES (1, 'u@example.test', 1, 1);
    INSERT INTO "Action" (id, name, type, binding_type) VALUES (1, '{"en_US":"Report"}', 'ir.actions.report', 'report');
    INSERT INTO "ActionReport" (action_id, model_name, report_type, report_name, unresolved_paperformat_id)
    VALUES (1, 'product.template', 'qweb-pdf', 'report.product', 9007199254740993);
    INSERT INTO "MailMessage" (id, subject, message_type) VALUES (1, 'Prior', 'comment');
    INSERT INTO "SalesTeam" (id, name) VALUES (1, '{"en_US":"Team"}');
    INSERT INTO "CrmTag" (id, name) VALUES (1, '{"en_US":"Tag"}');
    INSERT INTO "UtmStage" (id, name) VALUES (1, '{"en_US":"Stage"}');
    INSERT INTO "UtmCampaign" (id, name, title, user_id, stage_id) VALUES
      (11, 'campaign-eleven', '{"en_US":"Eleven"}', 1, 1),
      (22, 'campaign-twenty-two', '{"en_US":"Twenty two"}', 1, 1);
    INSERT INTO "UtmTag" (id, name) VALUES
      (11, '{"en_US":"tag-eleven"}'), (22, '{"en_US":"tag-twenty-two"}');
    -- Source-shaped history: tag_id holds the campaign, campaign_id holds the tag.
    INSERT INTO "UtmTagRel" (tag_id, campaign_id) VALUES (11, 22), (22, 11);
  `);
}

test('semantic rename preserves asymmetric links, targets, key order and prior rows', async () => {
  await withSchema('utm_semantic_join_upgrade', async (client) => {
    await seedBase(client);
    const beforePairs = await pairs(client, 'tag_id', 'campaign_id');
    expect(beforePairs).toEqual([
      { campaign_id: '11', tag_id: '22' },
      { campaign_id: '22', tag_id: '11' },
    ]);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await pairs(client, 'campaign_id', 'tag_id')).toEqual(beforePairs);
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT a.attname AS column_name, cl.relname AS target
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        JOIN pg_class cl ON cl.oid = c.confrelid
        WHERE c.connamespace = current_schema()::regnamespace
          AND c.conrelid = '"UtmTagRel"'::regclass AND c.contype = 'f'
        ORDER BY a.attname
      `)
      ).rows,
    ).toEqual([
      { column_name: 'campaign_id', target: 'UtmCampaign' },
      { column_name: 'tag_id', target: 'UtmTag' },
    ]);
    expect(
      (
        await client.query(`
        SELECT indexdef FROM pg_indexes
        WHERE schemaname = current_schema() AND tablename = 'UtmTagRel'
          AND indexname IN ('UtmTagRel_pkey','UtmTagRel_tag_id_campaign_id_idx')
        ORDER BY indexname
      `)
      ).rows
        .map((row) => row.indexdef)
        .join('\n'),
    ).toContain('btree (campaign_id, tag_id)');
    expect((await client.query('DELETE FROM "UtmCampaign" WHERE id = 11')).rowCount).toBe(1);
    expect(
      (await client.query('SELECT campaign_id FROM "UtmTagRel" WHERE campaign_id = 11')).rows,
    ).toEqual([]);
    expect(
      (await client.query('SELECT campaign_id FROM "UtmTagRel" WHERE campaign_id = 22')).rows,
    ).toEqual([{ campaign_id: '22' }]);
    expect(
      (
        await client.query(
          'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 1',
        )
      ).rows,
    ).toEqual([{ id: '9007199254740993' }]);
  });
});

test('semantic rename rolls back after a genuine failure', async () => {
  await withSchema('utm_semantic_join_reject', async (client) => {
    await seedBase(client);
    await client.query('ALTER TABLE "UtmTagRel" ADD COLUMN "UtmTagRel_campaign_id_tmp" integer');
    const beforePairs = await pairs(client, 'tag_id', 'campaign_id');
    const before = await snapshot(client);
    await expect(client.query(await migrationSql(migration))).rejects.toThrow(/already exists/);
    await client.query('ROLLBACK');
    expect(await pairs(client, 'tag_id', 'campaign_id')).toEqual(beforePairs);
    expect(await snapshot(client)).toEqual(before);
    expect(
      (
        await client.query(`
        SELECT a.attname AS column_name, cl.relname AS target
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        JOIN pg_class cl ON cl.oid = c.confrelid
        WHERE c.connamespace = current_schema()::regnamespace
          AND c.conrelid = '"UtmTagRel"'::regclass AND c.contype = 'f'
        ORDER BY a.attname
      `)
      ).rows,
    ).toEqual([
      { column_name: 'campaign_id', target: 'UtmTag' },
      { column_name: 'tag_id', target: 'UtmCampaign' },
    ]);
  });
});
