import {
  KE_ACCOUNTS,
  KE_TAX_GROUPS,
  KE_TAXES,
  type KeAccountBundleRow,
  type KeTaxBundleRow,
  type KeTaxGroupBundleRow,
} from './bundle';
import { KeTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_ke models/template_ke.py as pure data.
 *
 * Keys are Odoo field names verbatim: this package carries no Prisma schema, so
 * there is no rewrite-side column name to map to. Ref values are template-local
 * xmlids, exactly as the Odoo source writes them.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type KeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: KeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type KeTemplateFieldValues = Readonly<Record<string, KeTemplateDefaultValue>>;

export interface KeChartTemplateDefaults {
  /** `_get_ke_template_data` code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_ke_res_company` for the company being loaded. */
  readonly company: KeTemplateFieldValues;
  /** `_get_ke_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, KeTemplateFieldValues>>;
}

const literal = (value: string | boolean): KeTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: KeTemplateRefModel, xmlid: string): KeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ke.py:9-49 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped KE bundle every
 * target resolves, and a bundle missing one throws
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function keChartTemplateDefaults(
  accounts: readonly KeAccountBundleRow[] = KE_ACCOUNTS,
  taxes: readonly KeTaxBundleRow[] = KE_TAXES,
  taxGroups: readonly KeTaxGroupBundleRow[] = KE_TAX_GROUPS,
): KeChartTemplateDefaults {
  const defaults: KeChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // template_ke.py:19-38, in source order.
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.ke'),
      bank_account_code_prefix: literal('12000'),
      cash_account_code_prefix: literal('12500'),
      transfer_account_code_prefix: literal('12100'),
      account_default_pos_receivable_account_id: ref('account.account', 'ke110010'),
      income_currency_exchange_account_id: ref('account.account', 'ke5144'),
      expense_currency_exchange_account_id: ref('account.account', 'ke5144'),
      account_journal_early_pay_discount_loss_account_id: ref('account.account', 'ke5147'),
      account_journal_early_pay_discount_gain_account_id: ref('account.account', 'ke400710'),
      default_cash_difference_income_account_id: ref('account.account', 'ke5146'),
      default_cash_difference_expense_account_id: ref('account.account', 'ke5146'),
      account_sale_tax_id: ref('account.tax', 'ST16'),
      account_purchase_tax_id: ref('account.tax', 'PT16'),
      // Verbatim source literal: the field is a Selection (on_invoice /
      // on_payment), so Odoo's own data writes an invalid value here. Preserved
      // exactly; this package does not interpret it.
      tax_exigibility: literal('True'),
      expense_account_id: ref('account.account', 'ke5001'),
      income_account_id: ref('account.account', 'ke4001'),
      receivable_account_id: ref('account.account', 'ke1100'),
      payable_account_id: ref('account.account', 'ke2100'),
      account_stock_valuation_id: ref('account.account', 'ke1001'),
    },
    accounts: {
      // template_ke.py:44-48.
      ke1001: {
        account_stock_expense_id: ref('account.account', 'ke5001'),
        account_stock_variation_id: ref('account.account', 'ke500105'),
      },
    },
  };
  verifyTemplateDefaults(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function verifyTemplateDefaults(
  defaults: KeChartTemplateDefaults,
  accounts: readonly KeAccountBundleRow[],
  taxes: readonly KeTaxBundleRow[],
  taxGroups: readonly KeTaxGroupBundleRow[],
): void {
  const known: Record<KeTemplateRefModel, ReadonlySet<string>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups
        .map((row) => row.countryCode)
        .filter((code): code is string => code !== null)
        .map((code) => `base.${code.toLowerCase()}`),
    ),
  };
  const check = (path: string, value: KeTemplateDefaultValue): void => {
    if (value.kind !== 'ref') return;
    if (!known[value.model].has(value.xmlid)) {
      throw new KeTemplateError(
        'unknown_template_default_target',
        `${path}: unknown ${value.model} ${value.xmlid}`,
      );
    }
  };
  for (const [name, value] of Object.entries(defaults.company)) check(`company.${name}`, value);
  for (const [account, fields] of Object.entries(defaults.accounts)) {
    for (const [name, value] of Object.entries(fields)) check(`${account}.${name}`, value);
  }
}
