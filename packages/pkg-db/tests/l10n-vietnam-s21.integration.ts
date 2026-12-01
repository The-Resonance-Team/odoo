import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S21 (l10n-vietnam): the deferred tier 10 to 12 Vietnam addons (l10n_vn and the Viettel SInvoice e-invoice addons). The one new table carries the exact Odoo table name
// through @@map (Q5); sidecars keep the Prisma model name (ADR 0006); core tables stay clean.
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
const s21 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-l10n-vietnam-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s21.filter((entry) => !entry.sidecarOf);
const sidecars = s21.filter((entry) => entry.sidecarOf);
const envelope = `'enc:v1:k1:${'A'.repeat(38)}'`;

test('slice S21 counts match the storage map', () => {
  expect(ownTables).toHaveLength(1);
  expect(ownTables[0]?.table).toBe('l10n_vn_edi_viettel_sinvoice_symbol');
  expect(ownTables[0]?.columns).toContain('id');
  expect(sidecars).toHaveLength(11);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(34);
});

test('slice S21 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s21.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s21.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
  });
});

test('core tables gain no Vietnam column and nothing points at a tax table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const core = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name IN ('Company', 'Partner', 'AccountMove', 'AccountJournal', 'PosConfig', 'PosOrder', 'StockMove', 'StockPicking', 'StockWarehouse')
         AND column_name LIKE 'l10n\\_vn%'`,
    );
    expect(core.rows).toEqual([]);
    const names = s21.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;

test('symbol key, selection CHECKs and ciphertext CHECKs hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const symbol = (company: string, template = "'1/001'") =>
      insert('l10n_vn_edi_viettel_sinvoice_symbol', {
        company_id: company,
        name: "'C26TAA'",
        invoice_template_code: template,
      });
    expect(await state(symbol('1'))).toBeNull();
    expect(await state(symbol('1'))).toBe('23505');
    expect(await state(symbol('2'))).toBeNull();
    expect(await state(symbol('1', "'2/001'"))).toBeNull();
    const move = (id: string, extra: Record<string, string>) =>
      insert('"AccountMoveL10nVnEdiViettel"', { account_move_id: id, ...extra });
    expect(await state(move('1', { l10n_vn_edi_adjustment_type: "'1'" }))).toBeNull();
    expect(await state(move('2', { l10n_vn_edi_adjustment_type: "'3'" }))).toBe('23514');
    expect(await state(move('3', { l10n_vn_edi_invoice_state: "'sent'" }))).toBeNull();
    expect(await state(move('4', { l10n_vn_edi_invoice_state: "'paid'" }))).toBe('23514');
    const company = (id: string, extra: Record<string, string>) =>
      insert('"CompanyL10nVnEdiViettel"', { company_id: id, ...extra });
    expect(await state(company('1', { l10n_vn_edi_username: "'user'" }))).toBeNull();
    expect(await state(company('2', { l10n_vn_edi_password: "'plain'" }))).toBe('23514');
    expect(await state(company('3', { l10n_vn_edi_token: "'plain'" }))).toBe('23514');
    expect(
      await state(company('4', { l10n_vn_edi_password: envelope, l10n_vn_edi_token: envelope })),
    ).toBeNull();
  });
});

test('sidecars cascade with their owner and the symbol is restricted by its company', async () => {
  await inRolledBackTransaction(async (client) => {
    const constraints = await client.query<{ conrelid: string; confdeltype: string }>(
      `SELECT conrelid::regclass::text AS conrelid, confdeltype FROM pg_constraint
       WHERE contype = 'f' AND connamespace = current_schema()::regnamespace
         AND conrelid::regclass::text = ANY($1)
         AND conname ~ '(account_move_id|company_id|stock_picking_id|pos_order_id)_fkey$'`,
      [['"AccountMoveL10nVn"', '"CompanyL10nVnEdiViettel"', '"StockPickingL10nVnEdiViettelStock"']],
    );
    expect(constraints.rows.map((row) => row.confdeltype)).toEqual(['c', 'c', 'c']);
    const symbolOwner = await client.query<{ confdeltype: string }>(
      `SELECT confdeltype FROM pg_constraint
       WHERE contype = 'f' AND conname = 'l10n_vn_edi_viettel_sinvoice_symbol_company_id_fkey'`,
    );
    expect(symbolOwner.rows[0]?.confdeltype).toBe('r');
  });
});
