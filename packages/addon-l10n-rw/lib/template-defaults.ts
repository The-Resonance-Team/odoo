import {
  RW_ACCOUNTS,
  RW_TAX_GROUPS,
  RW_TAXES,
  type RwAccountBundleRow,
  type RwTaxBundleRow,
  type RwTaxGroupBundleRow,
} from './bundle';
import { RwTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_rw models/template_rw.py as pure data
 * (template_rw.py:9-35).
 *
 * This module only exposes the mapping; applying it to Company/CompanyAccount
 * rows is the ledger's chart-template loader and is out of scope. Keys are the
 * Odoo field names, and a ref value is the Odoo xmlid the loader resolves.
 *
 * Odoo keys _get_rw_res_company by self.env.company.id (template_rw.py:18);
 * the mapping targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type RwTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type RwTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | {
      readonly kind: 'ref';
      readonly model: RwTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type RwTemplateFieldValues = Readonly<Record<string, RwTemplateDefaultValue>>;

/** The RW template defaults (template_rw.py:9-35). */
export interface RwChartTemplateDefaults {
  /** _get_rw_template_data 'code_digits' (template_rw.py:10-13): 4-digit codes. */
  readonly codeDigits: string;
  /**
   * _get_rw_res_company (template_rw.py:15-35), applied to the loaded company.
   * Note the source's own mapping: deferred_revenue_account_id is the asset
   * rw_181 (Prepaid Expense) and deferred_expense_account_id is the liability
   * rw_342 (Deferred Income). Ported as written, not "corrected".
   */
  readonly company: RwTemplateFieldValues;
}

const literal = (value: string): RwTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: RwTemplateRefModel, xmlid: string): RwTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_rw.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped RW bundle every target
 * resolves, and a bundle missing one throws a typed
 * 'unknown_template_default_target' instead of returning a dangling default.
 */
export function rwChartTemplateDefaults(
  accounts: readonly RwAccountBundleRow[] = RW_ACCOUNTS,
  taxes: readonly RwTaxBundleRow[] = RW_TAXES,
  taxGroups: readonly RwTaxGroupBundleRow[] = RW_TAX_GROUPS,
): RwChartTemplateDefaults {
  const defaults: RwChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      // template_rw.py:19-33, in source order.
      account_fiscal_country_id: ref('res.country', 'base.rw'),
      cash_account_code_prefix: literal('101'),
      bank_account_code_prefix: literal('103'),
      transfer_account_code_prefix: literal('105'),
      account_default_pos_receivable_account_id: ref('account.account', 'rw_155'),
      income_currency_exchange_account_id: ref('account.account', 'rw_671'),
      expense_currency_exchange_account_id: ref('account.account', 'rw_672'),
      deferred_revenue_account_id: ref('account.account', 'rw_181'),
      deferred_expense_account_id: ref('account.account', 'rw_342'),
      account_sale_tax_id: ref('account.tax', 'VAT_S_IN_RW_18'),
      account_purchase_tax_id: ref('account.tax', 'VAT_P_IN_RW_18'),
      expense_account_id: ref('account.account', 'rw_510'),
      income_account_id: ref('account.account', 'rw_400'),
      receivable_account_id: ref('account.account', 'rw_190'),
      payable_account_id: ref('account.account', 'rw_311'),
    },
  };
  assertRwTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertRwTemplateTargets(
  defaults: RwChartTemplateDefaults,
  accounts: readonly RwAccountBundleRow[],
  taxes: readonly RwTaxBundleRow[],
  taxGroups: readonly RwTaxGroupBundleRow[],
): void {
  // base.rw has no bundle row of its own; the tax groups declare the RW
  // country (their country_id is base.rw), so their codes are the evidence.
  const known: Readonly<Record<RwTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new RwTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
