import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S23 (l10n-americas): the deferred tier 10 to 13 schema of 14 Latin American localization addons. The new tables carry the exact Odoo table name through @@map (Q5);
// sidecars keep the Prisma model name (ADR 0006); core tables stay clean; tax-linked tables and columns stay skipped (Q6).
type Entry = {
  prismaModel: string;
  table?: string;
  sourceMap: string;
  sidecarOf?: string;
  columns: string[];
};
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s23 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-l10n-americas-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s23.filter((entry) => !entry.sidecarOf);
const sidecars = s23.filter((entry) => entry.sidecarOf);

test('slice S23 counts match the storage map', () => {
  expect(ownTables).toHaveLength(9);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(9);
  expect(sidecars).toHaveLength(35);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(69);
  expect(ownTables.reduce((sum, entry) => sum + entry.columns.length, 0)).toBe(58);
  expect(new Set(s23.map(physical)).size).toBe(44);
});

test('slice S23 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s23.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s23.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
  });
});

test('core tables gain no l10n column and nothing points at a tax table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const core = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name IN ('Company', 'Partner', 'AccountMove', 'AccountMoveLine', 'AccountJournal', 'AccountAccount',
                            'Country', 'Currency', 'City', 'StockPicking', 'StockPickingType', 'SaleOrder', 'Website', 'PaymentMethod')
         AND column_name LIKE 'l10n\\_%'`,
    );
    expect(core.rows).toEqual([]);
    const names = s23.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '^"?account_?(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    // the two tax-linked tables exist; no l10n_* column sits on the Odoo-named tax tables themselves
    const skipped = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema()
         AND table_name IN ('l10n_ar_partner_tax', 'l10n_ar_afip_reponsibility_type_fiscal_pos_rel')`,
    );
    expect(skipped.rows.map((row: { table_name: string }) => row.table_name).sort()).toEqual([
      'l10n_ar_afip_reponsibility_type_fiscal_pos_rel',
      'l10n_ar_partner_tax',
    ]);
    const taxColumns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name ~* '^account_(tax|fiscal)' AND column_name LIKE 'l10n\\_%'`,
    );
    expect(taxColumns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;

test('unique keys, the copied CHECK and selection CHECKs hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const responsibility = (code: string, name: string) =>
      insert('l10n_ar_afip_responsibility_type', { code: `'${code}'`, name: `'${name}'` });
    expect(await state(responsibility('1', 'Registered'))).toBeNull();
    expect(await state(responsibility('1', 'Other'))).toBe('23505');
    expect(await state(responsibility('2', 'Registered'))).toBe('23505');
    expect(await state(responsibility('2', 'Other'))).toBeNull();
    const activity = (code: string) =>
      insert('l10n_ar_arca_activity', { code: `'${code}'`, name: `'Activity'` });
    expect(await state(activity('123456'))).toBeNull();
    expect(await state(activity('123456'))).toBe('23505');
    expect(await state(activity('1234567'))).toBe('23514');
    const range = (start: string, end: string) =>
      insert('l10n_br_zip_range', { city_id: '1', start: `'${start}'`, '"end"': `'${end}'` });
    expect(await state(range('01000', '01999'))).toBeNull();
    expect(await state(range('01000', '02999'))).toBe('23505');
    expect(await state(range('02000', '01999'))).toBe('23505');
    expect(await state(range('02000', '02999'))).toBeNull();
    const corregimiento = (city: string, name: string, code: string) =>
      insert('l10n_pa_res_city_corregimiento', {
        city_id: city,
        name: `'${name}'`,
        l10n_pa_code: `'${code}'`,
      });
    expect(await state(corregimiento('1', 'A', '010101'))).toBeNull();
    expect(await state(corregimiento('1', 'A', '010102'))).toBe('23505');
    expect(await state(corregimiento('2', 'A', '010103'))).toBeNull();
    expect(await state(corregimiento('2', 'B', '010101'))).toBe('23505');
    const city = (id: string, code: string) =>
      insert('"CityL10nPa"', { city_id: id, l10n_pa_code: `'${code}'` });
    expect(await state(city('1', '0101'))).toBeNull();
    expect(await state(city('2', '0101'))).toBe('23505');
    expect(await state(city('3', '0102'))).toBeNull();
    const partner = (id: string, extra: Record<string, string>) =>
      insert('"PartnerL10nAr"', { partner_id: id, ...extra });
    expect(await state(partner('1', { l10n_ar_gross_income_type: `'local'` }))).toBeNull();
    expect(await state(partner('2', { l10n_ar_gross_income_type: `'other'` }))).toBe('23514');
    const move = (id: string, extra: Record<string, string>) =>
      insert('"AccountMoveL10nDo"', { account_move_id: id, ...extra });
    expect(await state(move('1', { l10n_do_payment_type: `'7'` }))).toBeNull();
    expect(await state(move('2', { l10n_do_payment_type: `'8'` }))).toBe('23514');
    expect(await state(move('3', { l10n_do_purchase_type: `'11'` }))).toBeNull();
    expect(await state(move('4', { l10n_do_purchase_type: `'12'` }))).toBe('23514');
    const clPartner = (id: string, value: string) =>
      insert('"PartnerL10nCl"', { partner_id: id, l10n_cl_sii_taxpayer_type: `'${value}'` });
    expect(await state(clPartner('1', '4'))).toBeNull();
    expect(await state(clPartner('2', '5'))).toBe('23514');
  });
});

test('translated names must be json objects', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const district = (name: string) => insert('l10n_pe_res_city_district', { name });
    expect(await state(district(`'{"en_US": "Lima"}'::jsonb`))).toBeNull();
    expect(await state(district(`'"Lima"'::jsonb`))).toBe('23514');
    const payment = (name: string) => insert('l10n_ec_sri_payment', { name });
    expect(await state(payment(`'{"en_US": "Cash"}'::jsonb`))).toBeNull();
    expect(await state(payment(`'[1]'::jsonb`))).toBe('23514');
  });
});

test('sidecars cascade with their owner and new tables restrict their parents', async () => {
  await inRolledBackTransaction(async (client) => {
    const sidecarKeys = await client.query<{ confdeltype: string }>(
      `SELECT confdeltype FROM pg_constraint
       WHERE contype = 'f' AND connamespace = current_schema()::regnamespace
         AND conrelid::regclass::text = ANY($1)
         AND conname ~ '_(partner_id|account_move_id|city_id)_fkey$'`,
      [['"PartnerL10nAr"', '"AccountMoveL10nDo"', '"CityL10nPa"']],
    );
    expect(sidecarKeys.rows.map((row) => row.confdeltype)).toEqual(['c', 'c', 'c']);
    const zip = await client.query<{ confdeltype: string }>(
      `SELECT confdeltype FROM pg_constraint
       WHERE contype = 'f' AND conname = 'l10n_br_zip_range_city_id_fkey'`,
    );
    expect(zip.rows[0]?.confdeltype).toBe('r');
  });
});
