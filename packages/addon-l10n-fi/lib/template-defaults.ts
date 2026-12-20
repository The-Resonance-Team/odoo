import {
  FI_ACCOUNTS,
  FI_TAXES,
  FI_TAX_GROUPS,
  type FiAccountBundleRow,
  type FiTaxBundleRow,
  type FiTaxGroupBundleRow,
  type FiTranslatedText,
} from './bundle';
import { FiError } from './errors';

/**
 * Chart-template defaults of l10n_fi template_fi.py as pure data
 * (odoo-old @67611077d3ee, addons/l10n_fi/models/template_fi.py:8-36).
 *
 * No loader consumes this mapping in the package: loading rows into the
 * database is out of scope for this port (docs/diff/l10n-fi.md). Field names
 * are therefore Odoo's own snake_case names, not Prisma names; a future loader
 * maps them to its schema.
 *
 * Odoo keys _get_fi_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type FiTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type FiTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: FiTranslatedText }
  | { readonly kind: 'ref'; readonly model: FiTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type FiTemplateFieldValues = Readonly<Record<string, FiTemplateDefaultValue>>;

/** The Finnish template defaults: company fields plus per-account overrides. */
export interface FiChartTemplateDefaults {
  /** _get_fi_template_data code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** _get_fi_res_company, keyed by Odoo field name. */
  readonly company: FiTemplateFieldValues;
  /** _get_fi_account_account, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, FiTemplateFieldValues>>;
}

const literal = (value: string | boolean): FiTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: FiTemplateRefModel, xmlid: string): FiTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_fi.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped Finnish bundle every target
 * resolves, and a bundle missing one throws a typed
 * unknown_template_default_target instead of returning a dangling default.
 */
export function fiChartTemplateDefaults(
  accounts: readonly FiAccountBundleRow[] = FI_ACCOUNTS,
  taxes: readonly FiTaxBundleRow[] = FI_TAXES,
  taxGroups: readonly FiTaxGroupBundleRow[] = FI_TAX_GROUPS,
): FiChartTemplateDefaults {
  const defaults: FiChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      account_fiscal_country_id: ref('res.country', 'base.fi'),
      bank_account_code_prefix: literal('1921'),
      cash_account_code_prefix: literal('1910'),
      transfer_account_code_prefix: literal('1950'),
      account_default_pos_receivable_account_id: ref('account.account', 'account_1701'),
      income_currency_exchange_account_id: ref('account.account', 'account_3500'),
      expense_currency_exchange_account_id: ref('account.account', 'account_4380'),
      account_journal_early_pay_discount_loss_account_id: ref('account.account', 'account_4230'),
      account_journal_early_pay_discount_gain_account_id: ref('account.account', 'account_3500'),
      account_sale_tax_id: ref('account.tax', 'tax_dom_sales_goods_25_5'),
      account_purchase_tax_id: ref('account.tax', 'tax_dom_purchase_goods_25_5'),
      expense_account_id: ref('account.account', 'account_4000'),
      income_account_id: ref('account.account', 'account_3000'),
      receivable_account_id: ref('account.account', 'account_1701'),
      payable_account_id: ref('account.account', 'account_2871'),
      account_stock_valuation_id: ref('account.account', 'account_1501'),
    },
    accounts: {
      account_1501: {
        account_stock_expense_id: ref('account.account', 'account_4000'),
        account_stock_variation_id: ref('account.account', 'account_4400'),
      },
    },
  };
  assertFiTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertFiTemplateTargets(
  defaults: FiChartTemplateDefaults,
  accounts: readonly FiAccountBundleRow[],
  taxes: readonly FiTaxBundleRow[],
  taxGroups: readonly FiTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<FiTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    // base.fi has no bundle row of its own; the tax groups declare Finland
    // (their country_id is base.fi), so their ISO codes are the evidence.
    'res.country': new Set(
      taxGroups
        .filter((row) => row.countryCode !== null)
        .map((row) => `base.${(row.countryCode as string).toLowerCase()}`),
    ),
  };
  const visit = (where: string, fields: FiTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new FiError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
