import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S22 (l10n-europe): the deferred tier 10 to 13 schema of 51 European localization addons. The new tables carry the exact Odoo table name through @@map (Q5);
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
const s22 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-l10n-europe-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s22.filter((entry) => !entry.sidecarOf);
const sidecars = s22.filter((entry) => entry.sidecarOf);
const envelope = `'enc:v1:k1:${'A'.repeat(38)}'`;

test('slice S22 counts match the storage map', () => {
  expect(ownTables).toHaveLength(27);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(23);
  expect(sidecars).toHaveLength(97);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(321);
  expect(ownTables.reduce((sum, entry) => sum + entry.columns.length, 0)).toBe(221);
  expect(new Set(s22.map(physical)).size).toBe(124);
});

test('slice S22 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s22.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s22.forEach((entry) =>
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
         AND table_name IN ('Company', 'Partner', 'AccountMove', 'AccountMoveLine', 'AccountJournal', 'AccountPayment',
                            'PosConfig', 'PosOrder', 'StockMove', 'StockPicking', 'ProductTemplate', 'SaleOrder', 'Website')
         AND column_name LIKE 'l10n\\_%'`,
    );
    expect(core.rows).toEqual([]);
    const names = s22.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '^"?account_?(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    // the FK-dependent table of the Greek addon and every column an addon adds to the blocked account_tax stay out
    const skipped = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = 'l10n_gr_edi_preferred_classification'`,
    );
    expect(skipped.rows).toEqual([{ table_name: 'l10n_gr_edi_preferred_classification' }]);
    const taxColumns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND column_name = ANY($1)
         AND table_name IN ('account_tax', 'account_tax_group', 'account_fiscal_position')`,
      [
        [
          'tax_scope',
          'l10n_de_datev_code',
          'l10n_ee_kmd_inf_code',
          'l10n_es_applicability',
          'l10n_es_bien_inversion',
          'l10n_es_exempt_reason',
          'l10n_es_regime_code',
          'l10n_es_type',
          'l10n_es_edi_facturae_tax_type',
          'l10n_gr_edi_default_tax_exemption_category',
          'l10n_hr_tax_category_id',
          'l10n_hu_tax_type',
          'l10n_it_exempt_reason',
          'l10n_it_pension_fund_type',
          'l10n_it_withholding_reason',
          'l10n_it_withholding_type',
          'l10n_lt_tax_code',
          'l10n_no_standard_code',
          'l10n_it_edi_doi_tax_id',
          'l10n_it_edi_doi_fiscal_position_id',
        ],
      ],
    );
    expect(taxColumns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;

test('unique keys, copied CHECKs and selection CHECKs hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const office = (workplace: string) =>
      insert('l10n_cz_tax_office', { code: '1', region: `'{}'`, workplace_code: workplace });
    expect(await state(office('10'))).toBeNull();
    expect(await state(office('10'))).toBe('23505');
    expect(await state(office('11'))).toBeNull();
    const issuer = (company: string, obligado: string) =>
      insert('l10n_es_edi_verifactu_issuer', {
        company_id: company,
        obligado_partner_id: obligado,
      });
    expect(await state(issuer('1', '2'))).toBeNull();
    expect(await state(issuer('1', '2'))).toBe('23505');
    expect(await state(issuer('1', '3'))).toBeNull();
    const rate = (start: string) =>
      insert('l10n_fr_pdp_late_payment_penalty_rate', { period_start: start, rate: '10' });
    expect(await state(rate(`'2026-01-01'`))).toBeNull();
    expect(await state(rate(`'2026-01-01'`))).toBe('23505');
    const doi = (part2: string, threshold: string) =>
      insert('l10n_it_edi_doi_declaration_of_intent', {
        company_id: '1',
        currency_id: '1',
        partner_id: '1',
        issue_date: `'2026-01-01'`,
        start_date: `'2026-01-01'`,
        end_date: `'2026-12-31'`,
        state: `'draft'`,
        protocol_number_part1: `'08060120341'`,
        protocol_number_part2: part2,
        threshold,
      });
    expect(await state(doi(`'000001'`, '1000'))).toBeNull();
    expect(await state(doi(`'000001'`, '1000'))).toBe('23505');
    expect(await state(doi(`'000002'`, '0'))).toBe('23514');
    const verification = (date: string) =>
      insert('l10n_pl_bank_account_verification', {
        verification_date: date,
        partner_bank_account_number: `'PL61109010140000071219812874'`,
        partner_vat: `'5260001246'`,
        verification_status: `'valid'`,
      });
    expect(await state(verification(`'2026-01-01'`))).toBeNull();
    expect(await state(verification(`'2026-01-01'`))).toBe('23505');
    expect(await state(verification(`'2026-01-02'`))).toBeNull();
    const code = (table: string, value: string) =>
      insert(table, { code: `'${value}'`, name: `'name'` });
    expect(await state(code('l10n_pl_l10n_pl_tax_office', '0101'))).toBeNull();
    expect(await state(code('l10n_pl_l10n_pl_tax_office', '0101'))).toBe('23505');
    expect(await state(code('l10n_ro_cpv_code', '03000000-1'))).toBeNull();
    expect(await state(code('l10n_ro_cpv_code', '03000000-1'))).toBe('23505');
    const partner = (id: string, extra: Record<string, string>) =>
      insert('"PartnerL10nItEdi"', { partner_id: id, ...extra });
    expect(await state(partner('1', { l10n_it_codice_fiscale: `'RSSMRA80A01H501U'` }))).toBeNull();
    expect(await state(partner('2', { l10n_it_codice_fiscale: `'SHORT'` }))).toBe('23514');
    expect(await state(partner('3', { l10n_it_pa_index: `'ABC'` }))).toBe('23514');
    expect(await state(partner('4', { l10n_it_pa_index: `'ABCDEFG'` }))).toBeNull();
    const huCompany = (id: string, mode: string) =>
      insert('"CompanyL10nHuEdi"', { company_id: id, l10n_hu_edi_server_mode: `'${mode}'` });
    expect(await state(huCompany('1', 'test'))).toBeNull();
    expect(await state(huCompany('2', 'staging'))).toBe('23514');
  });
});

test('credential columns accept only ciphertext', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const secrets: Array<[string, string]> = [
      ['CompanyL10nGrEdi', 'l10n_gr_edi_aade_key'],
      ['CompanyL10nGrEdiEInvooBridge', 'l10n_gr_edi_methodoos_api_token'],
      ['CompanyL10nHrEdi', 'l10n_hr_mer_password'],
      ['CompanyL10nHuEdi', 'l10n_hu_edi_password'],
      ['CompanyL10nHuEdi', 'l10n_hu_edi_signature_key'],
      ['CompanyL10nHuEdi', 'l10n_hu_edi_replacement_key'],
      ['CompanyL10nPlEdi', 'l10n_pl_edi_access_token'],
      ['CompanyL10nPlEdi', 'l10n_pl_edi_refresh_token'],
      ['CompanyL10nRoEdi', 'l10n_ro_edi_access_token'],
      ['CompanyL10nRoEdi', 'l10n_ro_edi_client_secret'],
      ['CompanyL10nRoEdi', 'l10n_ro_edi_refresh_token'],
      ['CompanyL10nRsEdi', 'l10n_rs_edi_api_key'],
    ];
    const row = (table: string, index: number, column: string, value: string) =>
      insert(`"${table}"`, {
        company_id: String(100 + index),
        ...(table === 'CompanyL10nHrEdi' ? { l10n_hr_mer_connection_state: `'inactive'` } : {}),
        [column]: value,
      });
    await secrets.reduce(async (prior, [table, column], index) => {
      await prior;
      expect(await state(row(table, index, column, `'plain'`))).toBe('23514');
      expect(await state(row(table, index, column, envelope))).toBeNull();
    }, Promise.resolve());
    expect(
      await state(
        insert('"CompanyL10nHuEdi"', { company_id: '1', l10n_hu_edi_username: `'user'` }),
      ),
    ).toBeNull();
  });
});

test('sidecars cascade with their owner and new tables restrict their company', async () => {
  await inRolledBackTransaction(async (client) => {
    const sidecarKeys = await client.query<{ confdeltype: string }>(
      `SELECT confdeltype FROM pg_constraint
       WHERE contype = 'f' AND connamespace = current_schema()::regnamespace
         AND conrelid::regclass::text = ANY($1)
         AND conname ~ '_(company_id|account_move_id|partner_id)_fkey$'`,
      [['"CompanyL10nHuEdi"', '"AccountMoveL10nHuEdi"', '"PartnerL10nHuEdi"']],
    );
    expect(sidecarKeys.rows.map((row) => row.confdeltype)).toEqual(['c', 'c', 'c']);
    const issuer = await client.query<{ confdeltype: string }>(
      `SELECT confdeltype FROM pg_constraint
       WHERE contype = 'f' AND conname = 'l10n_es_edi_verifactu_issuer_company_id_fkey'`,
    );
    expect(issuer.rows[0]?.confdeltype).toBe('r');
  });
});
