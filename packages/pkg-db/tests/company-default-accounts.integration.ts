import { expect, test } from 'bun:test';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Storage for the res.company default account/tax columns declared by the
// account, purchase, sale and mrp_account addons (migrations
// t08_account__company_default_accounts, t09_purchase__purchasing_company_accrual_accounts,
// t10_sale__sales_orders_company_accrual_accounts, t10_mrp_account__company_production_cost).
// All columns are nullable Many2one-style references; Odoo's type_tax_use
// constraint on the default taxes is an ORM rule and is not enforced in SQL.
test('company default account and tax columns store references and clear on delete', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (9201, 'User'), (9202, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (9201, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE
        VALUES (9201, 'Company', 9202, 9201);
      INSERT INTO "Country" (id, code, name, postal_requirement) OVERRIDING SYSTEM VALUE
        VALUES (9201, 'VN', '{"en_US":"Vietnam"}', 'optional');
      INSERT INTO account_tax_group (id, name, company_id) OVERRIDING SYSTEM VALUE
        VALUES (9201, '{"en_US":"VAT"}', 9201);
      INSERT INTO account_tax (id, name, type_tax_use, amount_type, company_id, sequence, amount, tax_group_id, country_id)
      OVERRIDING SYSTEM VALUE VALUES
        (9201, '{"en_US":"Sale VAT"}', 'sale', 'percent', 9201, 1, 10, 9201, 9201),
        (9202, '{"en_US":"Purchase VAT"}', 'purchase', 'percent', 9201, 2, 10, 9201, 9201);
      INSERT INTO "AccountAccount" (id, name, account_type) OVERRIDING SYSTEM VALUE VALUES
        (9201, '{"en_US":"Income"}', 'income'), (9202, '{"en_US":"Expense"}', 'expense'),
        (9203, '{"en_US":"Receivable"}', 'asset_receivable'), (9204, '{"en_US":"Payable"}', 'liability_payable'),
        (9205, '{"en_US":"Stock valuation"}', 'asset_current'), (9206, '{"en_US":"Accrual"}', 'liability_current'),
        (9207, '{"en_US":"Production cost"}', 'expense_direct_cost');
      INSERT INTO "AccountJournal" (id, company_id, name, code, type, invoice_reference_type, invoice_reference_model)
      OVERRIDING SYSTEM VALUE VALUES (9201, 9201, '{"en_US":"Stock"}', 'STJ', 'general', 'invoice', 'odoo');
      INSERT INTO "CompanyAccount" (company_id, account_price_include, fiscalyear_last_day,
          fiscalyear_last_month, inventory_period, account_sale_tax_id, account_purchase_tax_id,
          income_account_id, expense_account_id, receivable_account_id, payable_account_id,
          account_stock_valuation_id, account_stock_journal_id)
        VALUES (9201, 'tax_excluded', 31, '12', 'manual', 9201, 9202, 9201, 9202, 9203, 9204, 9205, 9201);
      INSERT INTO "CompanyPurchase" (company_id, account_bills_to_receive_id, account_billed_not_received_id)
        VALUES (9201, 9206, 9206);
      INSERT INTO "CompanySale" (company_id, sale_invoice_policy, account_invoices_to_issue_id, account_invoiced_not_delivered_id)
        VALUES (9201, 'order', 9206, 9206);
      INSERT INTO "CompanyMrpAccount" (company_id, stock_account_production_cost_id)
        VALUES (9201, 9207);
    `);

    const row = (
      await client.query(
        `SELECT account_sale_tax_id::text AS sale_tax, account_purchase_tax_id::text AS purchase_tax,
                income_account_id::text AS income, expense_account_id::text AS expense,
                receivable_account_id::text AS receivable, payable_account_id::text AS payable,
                account_stock_valuation_id::text AS valuation, account_stock_journal_id::text AS journal
         FROM "CompanyAccount" WHERE company_id = 9201`,
      )
    ).rows[0];
    expect(row).toEqual({
      sale_tax: '9201',
      purchase_tax: '9202',
      income: '9201',
      expense: '9202',
      receivable: '9203',
      payable: '9204',
      valuation: '9205',
      journal: '9201',
    });
    const purchase = (
      await client.query(
        `SELECT account_bills_to_receive_id::text AS bills, account_billed_not_received_id::text AS billed
         FROM "CompanyPurchase" WHERE company_id = 9201`,
      )
    ).rows[0];
    expect(purchase).toEqual({ bills: '9206', billed: '9206' });
    const sale = (
      await client.query(
        `SELECT account_invoices_to_issue_id::text AS issue, account_invoiced_not_delivered_id::text AS delivered
         FROM "CompanySale" WHERE company_id = 9201`,
      )
    ).rows[0];
    expect(sale).toEqual({ issue: '9206', delivered: '9206' });
    const mrp = (
      await client.query(
        `SELECT stock_account_production_cost_id::text AS cost FROM "CompanyMrpAccount"
         WHERE company_id = 9201`,
      )
    ).rows[0];
    expect(mrp).toEqual({ cost: '9207' });

    // References must resolve; columns are nullable when no row is written.
    expect(
      await sqlState(
        client,
        'UPDATE "CompanyAccount" SET account_sale_tax_id = 999999 WHERE company_id = 9201',
      ),
    ).toBe('23503');
    expect(
      await sqlState(
        client,
        'UPDATE "CompanyMrpAccount" SET stock_account_production_cost_id = 999999 WHERE company_id = 9201',
      ),
    ).toBe('23503');

    // Deleting a referenced tax or account clears the defaults (SET NULL).
    // The mrp_account sidecar itself cascades from its company (asserted on
    // the constraint definition; a behavioural delete is blocked by the
    // company's other Restrict foreign keys).
    await client.query('DELETE FROM account_tax WHERE id = 9201');
    await client.query('DELETE FROM "AccountAccount" WHERE id = 9202');
    const cleared = (
      await client.query(
        `SELECT account_sale_tax_id::text AS sale_tax, expense_account_id::text AS expense
         FROM "CompanyAccount" WHERE company_id = 9201`,
      )
    ).rows[0];
    expect(cleared).toEqual({ sale_tax: null, expense: null });
    const cascade = (
      await client.query<{ def: string }>(
        `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conname = 'CompanyMrpAccount_company_id_fkey'`,
      )
    ).rows[0]?.def;
    expect(cascade).toContain('ON DELETE CASCADE');
  });
});
