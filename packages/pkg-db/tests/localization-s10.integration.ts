import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S10 (localization): tier 9 and lower addons only. Tier 10 and above, and the tax-blocked tables, are absent.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s10 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-localization-map.md',
);

const absentTables = [
  'AccountPaymentWithholdingLine', // tax-blocked (foreign keys to account_tax)
  'L10nArPartnerTax', // tax-blocked and tier 11
  'L10nInEwaybill', // tier 11
  'L10nLatamDocumentType', // tier 10
];
// Core stays clean: no country column on Company or Partner, they live in sidecars.
const coreColumns = [
  'ape',
  'l10n_fr_closing_sequence_id',
  'l10n_cn_vat_differential_taxation',
  'l10n_ca_pst',
];

test('slice S10 counts match the storage map', () => {
  expect(s10.filter((entry) => !entry.sidecarOf).length).toBe(8);
  expect(s10.filter((entry) => entry.sidecarOf).length).toBe(26);
  expect(
    s10
      .filter((entry) => entry.sidecarOf)
      .reduce((sum, entry) => sum + entry.columns.length - 1, 0),
  ).toBe(39);
});

test('slice S10 tables exist with the mapped columns and no naive timestamp', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s10.map((entry) => entry.prismaModel)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s10.forEach((entry) =>
      expect([...(byTable.get(entry.prismaModel) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
  });
});

test('deferred and tax-blocked tables are not created, core tables stay clean', async () => {
  await inRolledBackTransaction(async (client) => {
    const tables = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [absentTables],
    );
    expect(tables.rows).toEqual([]);
    const core = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name IN ('Company', 'Partner')
         AND column_name = ANY($1)`,
      [coreColumns],
    );
    expect(core.rows).toEqual([]);
  });
});

test('closed selection and jsonb CHECKs reject bad values', async () => {
  await inRolledBackTransaction(async (client) => {
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(`INSERT INTO "L10nKeItemCode" (code, tax_rate) VALUES ('1', 'Z')`)).toBe(
      '23514',
    );
    expect(
      await state(`INSERT INTO "L10nKeItemCode" (code, tax_rate) VALUES ('1', 'A')`),
    ).toBeNull();
    expect(await state(`INSERT INTO "L10nTrTaxOffice" (code, name) VALUES (1, '"text"')`)).toBe(
      '23514',
    );
    expect(
      await state(`INSERT INTO "L10nTrTaxOffice" (code, name) VALUES (1, '{"en_US":"Office"}')`),
    ).toBeNull();
  });
});

test('sidecars follow their owner and reject unknown owners', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`INSERT INTO "CompanyL10nFr" (company_id, ape) VALUES (1, '6201Z')`);
    expect(await sqlState(client, `INSERT INTO "CompanyL10nFr" (company_id) VALUES (99)`)).toBe(
      '23503',
    );
    await client.query(`DELETE FROM "User" WHERE id = 7; DELETE FROM "Company" WHERE id = 1`);
    expect((await client.query(`SELECT count(*)::int AS n FROM "CompanyL10nFr"`)).rows[0]).toEqual({
      n: 0,
    });
  });
});
