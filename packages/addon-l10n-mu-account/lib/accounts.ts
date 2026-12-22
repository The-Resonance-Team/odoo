// Mauritius chart of accounts (l10n_mu_account data/template/account.account-mu.csv).
//
// Hand-transcribed from the pinned Odoo 20 file (42 rows after the header),
// keeping every CSV value verbatim: the code as text (mu_pos_receivable is
// '122O' with the letter O, not a zero), the English msgid of the translated
// name, the account type, the account-module tag xmlids, and the raw
// reconcile/non_trade booleans.
//
// Odoo loads the rows through account.chart.template:
//   - reconcile is computed (precompute) when the CSV cell is empty:
//     false for income/expense/equity, true for receivable/payable,
//     otherwise the field default false
//     (account/models/account_account.py:113-115, 739-744). This CSV sets it
//     on every row, so null would mean "let the compute run".
//   - non_trade has the plain default false (account_account.py:151-153).
//   - tag_ids names account tags (account.account_tag_*), not tax tags.
// Loading the rows is ORM work and is out of scope; this module is the
// definition only.

export interface MuAccountBundleRow {
  readonly xmlid: string;
  /** CSV code verbatim; code_digits '6' pads it at load time. */
  readonly code: string;
  /** English source text of the translated name field. */
  readonly name: string;
  readonly accountType: string;
  /** Raw CSV value; null means the cell is empty and Odoo's compute runs. */
  readonly reconcile: boolean | null;
  /** Raw CSV value; an empty cell is the field default false. */
  readonly nonTrade: boolean;
  /** account-module tag xmlids linked by tag_ids. */
  readonly tagXmlids: readonly string[];
}

const row = (
  xmlid: string,
  name: string,
  code: string,
  accountType: string,
  reconcile: boolean,
  nonTrade = false,
  tagXmlids: readonly string[] = [],
): MuAccountBundleRow => ({
  xmlid,
  name,
  code,
  accountType,
  reconcile,
  nonTrade,
  tagXmlids,
});

export const MU_ACCOUNTS: readonly MuAccountBundleRow[] = [
  row('mu_current_assets', 'Current Assets', '1010', 'asset_current', false),
  row('mu_stock_in', 'Stock Interim (Received)', '1102', 'asset_current', true),
  row('mu_stock_valuation', 'Stock Valuation', '1101', 'asset_current', false),
  row('mu_stock_out', 'Stock Interim (Delivered)', '1103', 'asset_current', true),
  row('mu_cost_of_production', 'Cost of Production', '1104', 'asset_current', true),
  row('mu_receivable', 'Account Receivable', '1210', 'asset_receivable', true),
  row('mu_pos_receivable', 'Account Receivable (PoS)', '122O', 'asset_receivable', true),
  row('mu_to_receive_rec', 'Products to receive', '1230', 'asset_current', false),
  row('mu_tax_paid', 'Tax Paid', '1310', 'asset_current', false),
  row('mu_tax_receivable', 'Tax Receivable', '1320', 'asset_receivable', true, true),
  row('mu_prepayments', 'Prepayments', '1410', 'asset_prepayments', false),
  row('mu_fixed_assets', 'Fixed Asset', '1510', 'asset_fixed', false),
  row('mu_non_current_assets', 'Non-current assets', '1910', 'asset_non_current', false),
  row('mu_current_liabilities', 'Current Liabilities', '2010', 'liability_current', false),
  row('mu_payable', 'Account Payable', '2110', 'liability_payable', true),
  row('mu_to_receive_pay', 'Bills to receive', '2111', 'liability_current', true),
  row('mu_salary_payable', 'Salary Payable', '2300', 'liability_current', true),
  row('mu_employee_payroll_taxes', 'Employee Payroll Taxes', '2301', 'liability_current', true),
  row('mu_employer_payroll_taxes', 'Employer Payroll Taxes', '2302', 'liability_current', true),
  row('mu_tax_received', 'Tax Received', '2510', 'liability_current', false),
  row('mu_tax_payable', 'Tax Payable', '2520', 'liability_payable', true, true),
  row(
    'mu_non_current_liabilities',
    'Non-current Liabilities',
    '2910',
    'liability_non_current',
    false,
  ),
  row('mu_capital', 'Capital', '3010', 'equity', false),
  row('mu_dividends', 'Dividends', '3020', 'equity', false),
  row('mu_income', 'Product Sales', '4000', 'income', false, false, [
    'account.account_tag_operating',
  ]),
  row('mu_income_currency_exchange', 'Foreign Exchange Gain', '4410', 'income', false, false, [
    'account.account_tag_financing',
  ]),
  row('mu_cash_diff_income', 'Cash Difference Gain', '4420', 'income', false, false, [
    'account.account_tag_investing',
  ]),
  row('mu_cash_discount_loss', 'Cash Discount Loss', '4430', 'expense', false),
  row('mu_other_income', 'Other Income', '4500', 'income_other', false),
  row('mu_cost_of_goods_sold', 'Cost of Goods Sold', '5000', 'expense_direct_cost', false, false, [
    'account.account_tag_operating',
  ]),
  row('mu_expense', 'Expenses', '6000', 'expense', false, false, ['account.account_tag_operating']),
  row('mu_raw_materials', 'Raw Materials', '6010', 'expense', false),
  row('mu_change_stock', 'Change in Stock', '6030', 'expense', false),
  row('mu_expense_invest', 'Purchase of Equipments', '6110', 'expense', false, false, [
    'account.account_tag_investing',
  ]),
  row('mu_expense_rent', 'Rent', '6120', 'expense', false, false, [
    'account.account_tag_investing',
  ]),
  row('mu_expense_finance', 'Bank Fees', '6200', 'expense', false, false, [
    'account.account_tag_financing',
  ]),
  row('mu_expense_salary', 'Salary Expenses', '6300', 'expense', false, false, [
    'account.account_tag_operating',
  ]),
  row('mu_expense_currency_exchange', 'Foreign Exchange Loss', '6410', 'expense', false, false, [
    'account.account_tag_financing',
  ]),
  row('mu_cash_diff_expense', 'Cash Difference Loss', '6420', 'expense', false, false, [
    'account.account_tag_investing',
  ]),
  row('mu_cash_discount_gain', 'Cash Discount Gain', '6430', 'income', false),
  row('mu_expense_rd', 'RD Expenses', '9610', 'expense', false, false, [
    'account.account_tag_investing',
  ]),
  row('mu_expense_sales', 'Sales Expenses', '9620', 'expense', false, false, [
    'account.account_tag_investing',
  ]),
];
