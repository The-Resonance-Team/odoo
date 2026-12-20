import {
  DO_ACCOUNTS,
  DO_TAXES,
  DO_TAX_GROUPS,
  type DoAccountBundleRow,
  type DoTaxBundleRow,
  type DoTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_do template_do.py as pure data.
 *
 * Source: odoo-old/addons/l10n_do/models/template_do.py:9-44 (Odoo 20 @
 * 67611077d3ee). Only the data a caller applies to res.company and the chart
 * metadata is exposed; the ORM write and the account/journal creation stay in
 * the caller (no loader is ported).
 *
 * Keys are the Odoo field names verbatim, so the mapping keeps the source
 * spelling until a loader maps them to storage columns.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type DoTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type DoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: DoTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type DoTemplateFieldValues = Readonly<Record<string, DoTemplateDefaultValue>>;

/** The DO template defaults: code_digits plus the loaded company's values. */
export interface DoChartTemplateDefaults {
  /** `_get_do_template_data` `code_digits`: account codes are 8 digits. */
  readonly codeDigits: string;
  /** `_get_do_res_company` for the company being loaded. */
  readonly company: DoTemplateFieldValues;
}

const literal = (value: string | boolean): DoTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: DoTemplateRefModel, xmlid: string): DoTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_do.py (36 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped DO bundle every
 * target resolves, and a bundle missing one throws instead of returning a
 * dangling default.
 */
export function doChartTemplateDefaults(
  accounts: readonly DoAccountBundleRow[] = DO_ACCOUNTS,
  taxes: readonly DoTaxBundleRow[] = DO_TAXES,
  taxGroups: readonly DoTaxGroupBundleRow[] = DO_TAX_GROUPS,
): DoChartTemplateDefaults {
  const defaults: DoChartTemplateDefaults = {
    codeDigits: '8',
    company: {
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.do'),
      bank_account_code_prefix: literal('110102'),
      cash_account_code_prefix: literal('110101'),
      transfer_account_code_prefix: literal('11010100'),
      account_default_pos_receivable_account_id: ref('account.account', 'l10n_do_11030210'),
      income_currency_exchange_account_id: ref('account.account', 'l10n_do_42040100'),
      expense_currency_exchange_account_id: ref('account.account', 'l10n_do_61070800'),
      account_journal_early_pay_discount_loss_account_id: ref(
        'account.account',
        'l10n_do_61081000',
      ),
      account_journal_early_pay_discount_gain_account_id: ref(
        'account.account',
        'l10n_do_42040400',
      ),
      default_cash_difference_income_account_id: ref('account.account', 'l10n_do_42040300'),
      default_cash_difference_expense_account_id: ref('account.account', 'l10n_do_61080100'),
      account_sale_tax_id: ref('account.tax', 'tax_18_sale'),
      account_purchase_tax_id: ref('account.tax', 'tax_18_purch'),
      deferred_expense_account_id: ref('account.account', 'l10n_do_12090200'),
      deferred_revenue_account_id: ref('account.account', 'l10n_do_22030300'),
      income_account_id: ref('account.account', 'l10n_do_41010100'),
      expense_account_id: ref('account.account', 'l10n_do_51010100'),
      receivable_account_id: ref('account.account', 'l10n_do_11030201'),
      payable_account_id: ref('account.account', 'l10n_do_21010200'),
      downpayment_account_id: ref('account.account', 'l10n_do_22030100'),
      account_stock_valuation_id: ref('account.account', 'l10n_do_11050100'),
      account_production_wip_account_id: ref('account.account', 'l10n_do_13010100'),
      account_production_wip_overhead_account_id: ref('account.account', 'l10n_do_51020300'),
    },
  };
  assertDoTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertDoTemplateTargets(
  defaults: DoChartTemplateDefaults,
  accounts: readonly DoAccountBundleRow[],
  taxes: readonly DoTaxBundleRow[],
  taxGroups: readonly DoTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<DoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    // The tax groups declare the DO country (their country_id is base.do).
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new Error(
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
