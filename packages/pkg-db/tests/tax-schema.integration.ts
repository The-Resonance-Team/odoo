import { expect, test } from 'bun:test';
import { inRolledBackTransaction } from './modern-test-helpers';

const tables = [
  'account_tax_group',
  'account_tax',
  'account_tax_repartition_line',
  'account_fiscal_position',
  'account_fiscal_position_account',
  'account_tax_alternatives',
  'account_tax_filiation_rel',
  'account_fiscal_position_account_tax_rel',
  'account_fiscal_position_res_country_state_rel',
  'account_account_tag_account_tax_repartition_line_rel',
  'account_account_tax_default_rel',
  'account_move_line_account_tax_rel',
  'account_reconcile_model_line_account_tax_rel',
  'product_taxes_rel',
  'product_supplier_taxes_rel',
  'expense_tax',
  'account_tax_purchase_order_line_rel',
  'account_tax_pos_order_line_rel',
  'account_tax_sale_order_line_rel',
  'account_tax_sale_order_template_line_rel',
  'account_tax_stock_move_rel',
  'account_move_line_l10n_ph_original_tax_rel',
  'sale_order_line_l10n_ph_original_tax_rel',
  'account_fiscal_position_pos_config_rel',
  'l10n_ar_partner_tax',
  'l10n_ar_afip_reponsibility_type_fiscal_pos_rel',
  'l10n_gr_edi_preferred_classification',
  'account_payment_withholding_line',
];

test('the previously missing tax tables exist with identity ids and timestamptz', async () => {
  await inRolledBackTransaction(async (client) => {
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [tables],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...tables].sort());
    const identity = (
      await client.query<{ table_name: string; attidentity: string }>(
        `SELECT c.relname AS table_name, a.attidentity
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1)`,
        [
          [
            'account_tax',
            'account_tax_group',
            'account_tax_repartition_line',
            'account_fiscal_position',
            'account_fiscal_position_account',
            'account_payment_withholding_line',
          ],
        ],
      )
    ).rows;
    expect(identity.every((row) => row.attidentity === 'a')).toBe(true);
    const naive = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = ANY($1)
         AND data_type = 'timestamp without time zone'`,
      [tables],
    );
    expect(naive.rows).toEqual([]);
  });
});

test('the remaining tax-dependent tables and columns are stored', async () => {
  await inRolledBackTransaction(async (client) => {
    // The five tables of the second tax slice. The fifteen of the first slice are in the test above.
    const remainingTables = [
      'account_fiscal_position_pos_config_rel',
      'account_tax_purchase_order_line_rel',
      'account_tax_pos_order_line_rel',
      'expense_tax',
      'account_payment_withholding_line',
    ];
    const foundTables = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [remainingTables],
      )
    ).rows.map((row) => row.table_name);
    expect(foundTables.sort()).toEqual([...remainingTables].sort());

    // Owner foreign keys of the second slice, plus the privilege key the first slice already stored.
    const ownerColumns = [
      ['PurchaseOrder', 'fiscal_position_id'],
      ['PosConfig', 'default_fiscal_position_id'],
      ['PosOrder', 'fiscal_position_id'],
      ['PosPreset', 'fiscal_position_id'],
      ['account_payment_withholding_line', 'analytic_distribution'],
      ['l10n_ph_discount_privilege', 'fiscal_position_id'],
    ];
    const owners = (
      await client.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema()
           AND (table_name, column_name) IN (SELECT * FROM unnest($1::text[], $2::text[]))`,
        [ownerColumns.map(([table]) => table), ownerColumns.map(([, column]) => column)],
      )
    ).rows.map((row) => `${row.table_name}.${row.column_name}`);
    expect(owners.sort()).toEqual(
      ownerColumns.map(([table, column]) => `${table}.${column}`).sort(),
    );
    // The withholding line is tax-dependent through these two foreign keys as well.
    const withholding = (
      await client.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = 'account_payment_withholding_line'
           AND column_name IN ('tax_id', 'source_tax_id') ORDER BY column_name`,
      )
    ).rows.map((row) => row.column_name);
    expect(withholding).toEqual(['source_tax_id', 'tax_id']);

    // Eleven localization columns of tier 9 and lower addons: six from l10n_us_account,
    // two from l10n_account_withholding_tax, two from l10n_mx and one from l10n_ke.
    // Sources: l10n_us_account/models/account_tax.py, l10n_account_withholding_tax/models/account_tax.py:13-81,
    // l10n_mx/models/account_tax.py and l10n_ke/models/account_tax.py.
    const sidecars: Record<string, string[]> = {
      AccountTaxL10nUsAccount: [
        'l10n_us_jurisdiction_type',
        'l10n_us_state_id',
        'l10n_us_county_id',
        'l10n_us_city_id',
        'l10n_us_exempt_parent_tax_id',
        'l10n_us_nontaxable_parent_tax_id',
      ],
      AccountTaxL10nAccountWithholdingTax: ['is_withholding_tax', 'withholding_sequence_id'],
      AccountTaxL10nMx: ['l10n_mx_factor_type', 'l10n_mx_tax_type'],
      AccountTaxL10nKe: ['l10n_ke_item_code_id'],
    };
    const sidecarNames = Object.keys(sidecars);
    const stored = (
      await client.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [sidecarNames],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    stored.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    for (const [table, columns] of Object.entries(sidecars)) {
      expect([...(byTable.get(table) ?? [])].sort()).toEqual(['account_tax_id', ...columns].sort());
    }
    expect(sidecarNames.reduce((sum, table) => sum + (sidecars[table]?.length ?? 0), 0)).toBe(11);
    const onOwner = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'account_tax'
         AND column_name = ANY($1)`,
      [Object.values(sidecars).flat()],
    );
    expect(onOwner.rows).toEqual([]);
  });
});

test('a closed tax selection is rejected and an open Greek classification is not', async () => {
  await inRolledBackTransaction(async (client) => {
    const state = async (sql: string) => {
      await client.query('SAVEPOINT sp');
      try {
        await client.query(sql);
        await client.query('RELEASE SAVEPOINT sp');
        return null;
      } catch (error) {
        await client.query('ROLLBACK TO SAVEPOINT sp');
        return (error as { code?: string }).code ?? 'error';
      }
    };
    expect(
      await state(
        `INSERT INTO account_tax (name, type_tax_use, amount_type, company_id, sequence, amount, tax_group_id, country_id)
         VALUES ('{"en_US":"VAT"}', 'adjustment', 'percent', 1, 1, 10, 1, 1)`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `INSERT INTO l10n_gr_edi_preferred_classification (l10n_gr_edi_inv_type) VALUES ('not-a-closed-check')`,
      ),
    ).toBeNull();
  });
});
