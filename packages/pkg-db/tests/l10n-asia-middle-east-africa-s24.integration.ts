import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S24 (l10n-asia-middle-east-africa): the deferred tier 10 to 13 schema of 45 Asia, Middle East and Africa localization addons. The new tables carry the exact Odoo table name through @@map (Q5);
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
const s24 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-l10n-asia-middle-east-africa-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s24.filter((entry) => !entry.sidecarOf);
const sidecars = s24.filter((entry) => entry.sidecarOf);

test('slice S24 counts match the storage map', () => {
  expect(ownTables).toHaveLength(27);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(21);
  expect(sidecars).toHaveLength(90);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(267);
  expect(ownTables.reduce((sum, entry) => sum + entry.columns.length, 0)).toBe(194);
  expect(new Set(s24.map(physical)).size).toBe(117);
});

test('slice S24 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s24.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s24.forEach((entry) =>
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
         AND table_name IN ('Company', 'Partner', 'AccountMove', 'AccountMoveLine', 'AccountJournal', 'AccountAccount', 'AccountPayment',
                            'AccountPaymentTerm', 'CountryRegion', 'HrWorkEntryType', 'PartnerBankAccount', 'PosConfig', 'PosOrder',
                            'PosOrderLine', 'PosPaymentMethod', 'ProductTemplate', 'ProductVariant', 'StockMove', 'UnitOfMeasure',
                            'hr_leave', 'sale_order')
         AND column_name LIKE 'l10n\\_%'`,
    );
    expect(core.rows).toEqual([]);
    const names = s24.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '^"?account_?(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(
      links.rows
        .map((row: { source: string; target: string }) => `${row.source}->${row.target}`)
        .sort(),
    ).toEqual([
      '"L10nInEwaybillL10nInEwaybillStock"->account_fiscal_position',
      'l10n_ph_discount_privilege->account_fiscal_position',
    ]);
    const skipped = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema()
         AND table_name IN ('account_tax_stock_move_rel', 'account_move_line_l10n_ph_original_tax_rel',
                            'sale_order_line_l10n_ph_original_tax_rel')`,
    );
    expect(skipped.rows.map((row) => row.table_name).sort()).toEqual([
      'account_move_line_l10n_ph_original_tax_rel',
      'account_tax_stock_move_rel',
      'sale_order_line_l10n_ph_original_tax_rel',
    ]);
    const fiscalPosition = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'l10n_in_ewaybill' AND column_name = 'fiscal_position_id'`,
    );
    expect(fiscalPosition.rows).toEqual([]);
    // the discount privilege table is ported without its tax-linked column
    const privilegeFiscalPosition = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'l10n_ph_discount_privilege' AND column_name = 'fiscal_position_id'`,
    );
    expect(privilegeFiscalPosition.rows).toEqual([{ column_name: 'fiscal_position_id' }]);
    const taxColumns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name ~* '^account_(tax|fiscal)' AND column_name LIKE 'l10n\\_%'`,
    );
    expect(taxColumns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;
const envelope = `'enc:v1:k1:${'A'.repeat(38)}'`;

test('unique keys, the copied CHECKs and selection CHECKs hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const type = (code: string) =>
      insert('l10n_ae_transaction_type', { code: `'${code}'`, name: `'{"en_US": "T"}'::jsonb` });
    expect(await state(type('10000000'))).toBeNull();
    expect(await state(type('10000000'))).toBe('23505');
    const pan = (name: string, extra: Record<string, string> = {}) =>
      insert('l10n_in_pan_entity', { name: `'${name}'`, ...extra });
    expect(await state(pan('ABCDE1234F'))).toBeNull();
    expect(await state(pan('ABCDE1234F'))).toBe('23505');
    expect(await state(pan('ABCDE1234G', { msme_type: `'micro'` }))).toBeNull();
    expect(await state(pan('ABCDE1234H', { msme_type: `'huge'` }))).toBe('23514');
    const port = (code: string) =>
      insert('l10n_in_port_code', { code: `'${code}'`, name: `'Port'` });
    expect(await state(port('INMAA1'))).toBeNull();
    expect(await state(port('INMAA1'))).toBe('23505');
    const drive = (user: string, company: string, pin: string) =>
      insert('l10n_eg_edi_thumb_drive', {
        user_id: user,
        company_id: company,
        pin,
        access_token: envelope,
      });
    expect(await state(drive('1', '1', envelope))).toBeNull();
    expect(await state(drive('1', '1', envelope))).toBe('23505');
    expect(await state(drive('2', '1', envelope))).toBeNull();
    expect(await state(drive('3', '1', `'plain'`))).toBe('23514');
    const document = (model: string, id: string) =>
      insert('l10n_sa_edi_document', {
        company_id: '1',
        journal_id: '1',
        res_model: `'${model}'`,
        res_id: id,
      });
    expect(await state(document('account.move', '1'))).toBeNull();
    expect(await state(document('account.move', '1'))).toBe('23505');
    expect(await state(document('pos.order', '1'))).toBeNull();
    expect(await state(document('sale.order', '2'))).toBe('23514');
    const partner = (id: string, building: string, plot: string) =>
      insert('"PartnerL10nSaEdi"', {
        partner_id: id,
        l10n_sa_edi_building_number: building,
        l10n_sa_edi_plot_identification: plot,
      });
    expect(await state(partner('1', `'1234'`, `'5678'`))).toBeNull();
    expect(await state(partner('2', 'NULL', 'NULL'))).toBeNull();
    expect(await state(partner('3', `'123'`, 'NULL'))).toBe('23514');
    expect(await state(partner('4', 'NULL', `'12a4'`))).toBe('23514');
    const upi = (id: string, value: string) =>
      insert('"PosPaymentMethodL10nInPos"', { pos_payment_method_id: id, upi_identifier: value });
    expect(await state(upi('1', `'a@upi'`))).toBeNull();
    expect(await state(upi('2', `'a@upi'`))).toBe('23505');
    expect(await state(upi('3', 'NULL'))).toBeNull();
    expect(await state(upi('4', 'NULL'))).toBeNull();
  });
});

test('l10n_ph_discount_privilege: unique (name, company_id), closed discount type, category link', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const privilege = (name: string, company: string, type = 'pwd') =>
      insert('l10n_ph_discount_privilege', {
        name: `'${name}'`,
        company_id: company,
        account_id: '1',
        discount_type: `'${type}'`,
        discount_amount: '0.2',
      });
    expect(await state(privilege('PWD', '1'))).toBeNull();
    expect(await state(privilege('PWD', '1'))).toBe('23505');
    expect(await state(privilege('PWD', '2'))).toBeNull();
    expect(await state(privilege('SC', '1', 'sc'))).toBeNull();
    expect(await state(privilege('Other', '1', 'senior'))).toBe('23514');
    const link = (privilegeId: string, category: string) =>
      insert('l10n_ph_discount_privilege_product_category_rel', {
        l10n_ph_discount_privilege_id: privilegeId,
        product_category_id: category,
      });
    expect(await state(link('1', '1'))).toBeNull();
    expect(await state(link('1', '1'))).toBe('23505');
  });
});

test('credentials are ciphertext, the mixed-case ECPay column keeps its Odoo name', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const company = (id: string, key: string, iv: string) =>
      insert('"CompanyL10nTwEdiEcpay"', {
        company_id: id,
        l10n_tw_edi_ecpay_hashkey: key,
        '"l10n_tw_edi_ecpay_hashIV"': iv,
      });
    expect(await state(company('1', envelope, envelope))).toBeNull();
    expect(await state(company('2', envelope, `'plain'`))).toBe('23514');
    expect(await state(company('3', `'plain'`, envelope))).toBe('23514');
    const journal = (id: string, json: string) =>
      insert('"AccountJournalL10nSaEdi"', {
        account_journal_id: id,
        l10n_sa_production_csid_json: json,
      });
    expect(await state(journal('1', envelope))).toBeNull();
    expect(await state(journal('2', `'{"secret": "x"}'`))).toBe('23514');
  });
});

test('translated names must be json objects and the debit-note index is partial', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const type = (name: string) => insert('l10n_ae_transaction_type', { code: `'10000000'`, name });
    expect(await state(type(`'"T"'::jsonb`))).toBe('23514');
    const index = await client.query<{ indexdef: string }>(
      `SELECT indexdef FROM pg_indexes
       WHERE schemaname = current_schema() AND indexname = 'myinvois_document__is_debit_note_index'`,
    );
    expect(index.rows[0]?.indexdef).toContain('WHERE (is_debit_note IS TRUE)');
  });
});

test('sidecars cascade with their owner and the PAN entity restricts its partners', async () => {
  await inRolledBackTransaction(async (client) => {
    const actions = await client.query<{ conname: string; confdeltype: string }>(
      `SELECT conname, confdeltype FROM pg_constraint
       WHERE contype = 'f' AND connamespace = current_schema()::regnamespace AND conname = ANY($1)`,
      [
        [
          'PartnerL10nIn_partner_id_fkey',
          'CompanyL10nIn_company_id_fkey',
          'AccountMoveL10nIn_account_move_id_fkey',
          'PartnerL10nIn_l10n_in_pan_entity_id_fkey',
        ],
      ],
    );
    const byName = Object.fromEntries(actions.rows.map((row) => [row.conname, row.confdeltype]));
    expect(byName).toEqual({
      PartnerL10nIn_partner_id_fkey: 'c',
      CompanyL10nIn_company_id_fkey: 'c',
      AccountMoveL10nIn_account_move_id_fkey: 'c',
      PartnerL10nIn_l10n_in_pan_entity_id_fkey: 'r',
    });
  });
});
