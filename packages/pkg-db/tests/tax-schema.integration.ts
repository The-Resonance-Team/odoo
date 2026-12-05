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
