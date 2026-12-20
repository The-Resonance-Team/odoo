import { NL_ACCOUNTS, NL_TAXES, NL_TAX_GROUPS } from './bundle';
import { NlDataError } from './errors';
import type { NlAccountBundleRow, NlTaxBundleRow, NlTaxGroupBundleRow } from './types';

/**
 * Chart-template defaults of l10n_nl models/template_nl.py as pure data.
 *
 * This package has no storage schema: keys are Odoo field names verbatim and
 * the caller maps them onto its own rows. Odoo keys _get_nl_res_company by
 * self.env.company.id; the company mapping targets the company being loaded,
 * so no id appears here. Values that Odoo writes as xmlid/delegating refs are
 * tagged with their target model and chart-template key.
 *
 * Source: odoo-old/addons/l10n_nl/models/template_nl.py:9-50.
 */

/** A template default's target model. */
export type NlTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type NlTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: NlTemplateRefModel; readonly key: string };

/** A row's field-name to default-value mapping. */
export type NlTemplateFieldValues = Readonly<Record<string, NlTemplateDefaultValue>>;

/** The NL template defaults. */
export interface NlChartTemplateDefaults {
  readonly templateCode: 'nl';
  /** _get_nl_template_data (template_nl.py:9-13): account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_nl_res_company (template_nl.py:15-41), keyed by Odoo field name. */
  readonly company: NlTemplateFieldValues;
  /** _get_nl_account_account (template_nl.py:43-50), keyed by account template key. */
  readonly accounts: Readonly<Record<string, NlTemplateFieldValues>>;
}

const literal = (value: string | boolean): NlTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (model: NlTemplateRefModel, key: string): NlTemplateDefaultValue => ({
  kind: 'ref',
  model,
  key,
});

/**
 * Every default of template_nl.py. The bundle arguments exist for the
 * fail-closed check: with the shipped NL bundle every target resolves, and a
 * bundle missing one throws a typed `unknown_template_default_target`
 * instead of returning a dangling default.
 */
export function nlChartTemplateDefaults(
  accounts: readonly NlAccountBundleRow[] = NL_ACCOUNTS,
  taxes: readonly NlTaxBundleRow[] = NL_TAXES,
  taxGroups: readonly NlTaxGroupBundleRow[] = NL_TAX_GROUPS,
): NlChartTemplateDefaults {
  const defaults: NlChartTemplateDefaults = {
    templateCode: 'nl',
    codeDigits: '6',
    company: {
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.nl'),
      bank_account_code_prefix: literal('103'),
      cash_account_code_prefix: literal('101'),
      transfer_account_code_prefix: literal('1060'),
      account_default_pos_receivable_account_id: ref('account.account', 'recv_pos'),
      income_currency_exchange_account_id: ref('account.account', '8920'),
      expense_currency_exchange_account_id: ref('account.account', '4920'),
      account_journal_early_pay_discount_loss_account_id: ref('account.account', '7065'),
      account_journal_early_pay_discount_gain_account_id: ref('account.account', '8065'),
      l10n_nl_rounding_difference_loss_account_id: ref('account.account', '4960'),
      l10n_nl_rounding_difference_profit_account_id: ref('account.account', '4950'),
      account_sale_tax_id: ref('account.tax', 'btw_21'),
      account_purchase_tax_id: ref('account.tax', 'btw_21_buy'),
      expense_account_id: ref('account.account', '7001'),
      income_account_id: ref('account.account', '8001'),
      receivable_account_id: ref('account.account', 'recv'),
      payable_account_id: ref('account.account', 'pay'),
      deferred_expense_account_id: ref('account.account', '1205'),
      deferred_revenue_account_id: ref('account.account', '1405'),
      account_stock_valuation_id: ref('account.account', '3001'),
    },
    accounts: {
      '3001': {
        account_stock_expense_id: ref('account.account', '7000'),
        account_stock_variation_id: ref('account.account', '7090'),
      },
    },
  };
  assertNlTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertNlTemplateTargets(
  defaults: NlChartTemplateDefaults,
  accounts: readonly NlAccountBundleRow[],
  taxes: readonly NlTaxBundleRow[],
  taxGroups: readonly NlTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<NlTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.key)),
    'account.tax': new Set(taxes.map((row) => row.key)),
    // The tax groups declare the NL country (their country_id is base.nl).
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: NlTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.key)) {
        throw new NlDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.key}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [key, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${key}`, fields);
  }
}
