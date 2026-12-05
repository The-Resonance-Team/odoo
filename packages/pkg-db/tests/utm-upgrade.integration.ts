import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { migrationSql } from './migration-history';
import { withHistory } from './modern-test-helpers';

const migration = '20261128330000_base_utm';

async function snapshot(client: Client) {
  return (
    await client.query(`
      SELECT * FROM (
        SELECT 'User' AS table_name, to_jsonb(record)::text AS value FROM "User" AS record
        UNION ALL SELECT 'SalesTeam', to_jsonb(record)::text FROM "SalesTeam" AS record
        UNION ALL SELECT 'CrmTag', to_jsonb(record)::text FROM "CrmTag" AS record
        UNION ALL SELECT 'CrmTeamMember', to_jsonb(record)::text FROM "CrmTeamMember" AS record
        UNION ALL SELECT 'MailMessage', to_jsonb(record)::text FROM "MailMessage" AS record
        UNION ALL SELECT 'MailMail', to_jsonb(record)::text FROM "MailMail" AS record
        UNION ALL SELECT 'ActionReport', to_jsonb(record)::text FROM "ActionReport" AS record
        UNION ALL SELECT 'DefaultValue', to_jsonb(record)::text FROM "DefaultValue" AS record
      ) AS result ORDER BY table_name, value
    `)
  ).rows;
}

async function rejectSql(client: Client, sql: string, code: string, values: unknown[] = []) {
  await client.query('SAVEPOINT rejected_write');
  await expect(client.query(sql, values)).rejects.toMatchObject({ code });
  await client.query('ROLLBACK TO SAVEPOINT rejected_write');
  await client.query('RELEASE SAVEPOINT rejected_write');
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
    INSERT INTO "MailMail" (id, mail_message_id, state) VALUES (1, 1, 'outgoing');
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order")
    VALUES (1, '{"en_US":"Product"}', 'product.template', 'id');
    INSERT INTO "ModelFieldMetadata" (id, model_id, name, technical_model_name, field_description, field_type, state)
    VALUES (1, 1, 'name', 'product.template', '{"en_US":"Name"}', 'char', 'base');
    INSERT INTO "DefaultValue" (id, field_id, json_value) VALUES (1, 1, '"keep"');
    INSERT INTO "SalesTeam" (id, name) VALUES (1, '{"en_US":"Team"}');
    INSERT INTO "CrmTag" (id, name) VALUES (1, '{"en_US":"Tag"}');
    INSERT INTO "CrmTeamMember" (id, crm_team_id, user_id) VALUES (1, 1, 1);
  `);
}

test('utm migration preserves prior rows and adds source constraints and joins', async () => {
  await withHistory(
    'utm_upgrade',
    '20261128320000_sales_team_tag_unique_constraint',
    async (client) => {
      await seedBase(client);
      const before = await snapshot(client);
      await client.query(await migrationSql(migration));
      expect(await snapshot(client)).toEqual(before);
      expect(
        (
          await client.query(`
        SELECT conname FROM pg_constraint
        WHERE connamespace = current_schema()::regnamespace AND contype = 'u'
          AND conname IN ('utm_campaign_unique_name','utm_medium_unique_name','utm_source_unique_name','utm_tag_name_uniq')
        ORDER BY conname
      `)
        ).rows,
      ).toEqual([
        { conname: 'utm_campaign_unique_name' },
        { conname: 'utm_medium_unique_name' },
        { conname: 'utm_source_unique_name' },
        { conname: 'utm_tag_name_uniq' },
      ]);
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
      expect(
        (
          await client.query(`
        SELECT table_name, column_name, data_type FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND ((table_name = 'UtmCampaign' AND column_name IN ('name','title'))
            OR (table_name IN ('UtmMedium','UtmSource') AND column_name = 'name'))
        ORDER BY table_name, column_name
      `)
        ).rows,
      ).toEqual([
        { table_name: 'UtmCampaign', column_name: 'name', data_type: 'text' },
        { table_name: 'UtmCampaign', column_name: 'title', data_type: 'jsonb' },
        { table_name: 'UtmMedium', column_name: 'name', data_type: 'text' },
        { table_name: 'UtmSource', column_name: 'name', data_type: 'text' },
      ]);
      expect(
        (
          await client.query(`
        SELECT table_name, column_name, column_default FROM information_schema.columns
        WHERE table_schema = current_schema() AND column_name IN ('active','sequence','color')
          AND table_name IN ('UtmCampaign','UtmStage','UtmMedium','UtmTag')
        ORDER BY table_name, column_name
      `)
        ).rows,
      ).toEqual([
        {
          table_name: 'UtmCampaign',
          column_name: 'active',
          column_default: null,
        },
        { table_name: 'UtmCampaign', column_name: 'color', column_default: null },
        { table_name: 'UtmMedium', column_name: 'active', column_default: null },
        { table_name: 'UtmStage', column_name: 'sequence', column_default: null },
        { table_name: 'UtmTag', column_name: 'color', column_default: null },
      ]);

      await client.query('BEGIN');
      await client.query(`
      INSERT INTO "UtmStage" (id, name) VALUES (1, '{"en_US":"New"}');
      INSERT INTO "UtmCampaign" (id, name, title, user_id, stage_id) VALUES
        (1, 'big-9007199254740993', '{"en_US":"Big"}', 1, 1);
      INSERT INTO "UtmTag" (id, name) VALUES (1, '{"en_US":"Tag"}');
      INSERT INTO "UtmTagRel" (tag_id, campaign_id) VALUES (1, 1);
      INSERT INTO "UtmMedium" (id, name) VALUES (1, 'email');
      INSERT INTO "UtmSource" (id, name) VALUES (1, 'google');
    `);
      expect(
        (await client.query('SELECT id::text AS id FROM "UtmCampaign" WHERE id = 1')).rows,
      ).toEqual([{ id: '1' }]);
      expect(
        (
          await client.query(`
        SELECT t.name FROM "UtmTagRel" r JOIN "UtmTag" t ON t.id = r.campaign_id WHERE r.tag_id = 1
      `)
        ).rows,
      ).toEqual([{ name: { en_US: 'Tag' } }]);
      await rejectSql(
        client,
        'INSERT INTO "UtmCampaign" (id, name, title, user_id, stage_id) VALUES (2, $1, $2, 1, 1)',
        '23505',
        ['big-9007199254740993', '{"en_US":"Dupe"}'],
      );
      await client.query('SAVEPOINT rejected_write');
      await expect(client.query('DELETE FROM "UtmStage" WHERE id = 1')).rejects.toThrow(/RESTRICT/);
      await client.query('ROLLBACK TO SAVEPOINT rejected_write');
      await client.query('RELEASE SAVEPOINT rejected_write');
      await client.query('DELETE FROM "UtmCampaign" WHERE id = 1');
      expect((await client.query('SELECT tag_id FROM "UtmTagRel" WHERE tag_id = 1')).rows).toEqual(
        [],
      );
      expect(
        (
          await client.query(
            'SELECT unresolved_paperformat_id::text AS id FROM "ActionReport" WHERE action_id = 1',
          )
        ).rows,
      ).toEqual([{ id: '9007199254740993' }]);
      await client.query('ROLLBACK');
    },
  );
});

test('utm migration rolls back every new object after a genuine failure', async () => {
  await withHistory(
    'utm_reject',
    '20261128320000_sales_team_tag_unique_constraint',
    async (client) => {
      await seedBase(client);
      await client.query('CREATE TABLE "UtmCampaign" (id integer)');
      const before = await snapshot(client);
      await expect(client.query(await migrationSql(migration))).rejects.toMatchObject({
        code: '42P07',
      });
      await client.query('ROLLBACK');
      expect(await snapshot(client)).toEqual(before);
      expect(
        (
          await client.query(`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name IN ('UtmStage','UtmMedium','UtmSource','UtmTag','UtmTagRel')
        ORDER BY table_name
      `)
        ).rows,
      ).toEqual([]);
    },
  );
});
