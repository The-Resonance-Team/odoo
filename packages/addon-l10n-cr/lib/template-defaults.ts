import {
  CR_ACCOUNTS,
  CR_TAXES,
  CR_TAX_GROUPS,
  type CrAccountBundleRow,
  type CrTaxBundleRow,
  type CrTaxGroupBundleRow,
} from './bundle';
import { CrDataError } from './errors';

/**
 * Chart-template defaults of l10n_cr template_cr.py as pure data.
 *
 * No rewrite model consumes this mapping yet (the ORM loading is out of
 * scope), so the keys stay Odoo's snake_case field names. A later loader can
 * map them.
 */

/** Target model of a template default referenced by its Odoo xmlid. */
export type CrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

export type CrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: CrTemplateRefModel; readonly xmlid: string };

export type CrTemplateFieldValues = Readonly<Record<string, CrTemplateDefaultValue>>;

/** The l10n_cr template defaults: company values and per-account overrides. */
export interface CrChartTemplateDefaults {
  /**
   * `_get_cr_template_data` returns {} (template_cr.py:9-11), so account's
   * default code_digits 6 applies (chart_template.py:549). Every CR code is
   * `0.NNNNNN` (8 characters), longer than 6, so the padding is a no-op.
   */
  readonly codeDigits: string;
  /** `_get_cr_res_company`, applied to the loaded company (template_cr.py:13-32). */
  readonly company: CrTemplateFieldValues;
  /** `_get_cr_account_account`, keyed by account xmlid (template_cr.py:34-41). */
  readonly accounts: Readonly<Record<string, CrTemplateFieldValues>>;
}

const literal = (value: string | boolean): CrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: CrTemplateRefModel, xmlid: string): CrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_cr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed checks: with the shipped CR bundle every target
 * resolves, and a bundle missing one throws
 * `unknown_template_default_target` instead of returning a dangling default.
 * The default sale/purchase taxes are also checked against Odoo's constraint
 * (company.py:455-460).
 */
export function crChartTemplateDefaults(
  accounts: readonly CrAccountBundleRow[] = CR_ACCOUNTS,
  taxes: readonly CrTaxBundleRow[] = CR_TAXES,
  taxGroups: readonly CrTaxGroupBundleRow[] = CR_TAX_GROUPS,
): CrChartTemplateDefaults {
  const defaults: CrChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_cr_res_company, template_cr.py:16-31
      account_fiscal_country_id: ref('res.country', 'base.cr'),
      bank_account_code_prefix: literal('0.1112'),
      cash_account_code_prefix: literal('0.1111'),
      transfer_account_code_prefix: literal('0.1114'),
      account_default_pos_receivable_account_id: ref(
        'account.account',
        'account_account_template_0_112011',
      ),
      income_currency_exchange_account_id: ref(
        'account.account',
        'account_account_template_0_450001',
      ),
      expense_currency_exchange_account_id: ref(
        'account.account',
        'account_account_template_0_530004',
      ),
      account_sale_tax_id: ref('account.tax', 'account_tax_template_IV_0'),
      account_purchase_tax_id: ref('account.tax', 'account_tax_template_IV_1'),
      income_account_id: ref('account.account', 'account_account_template_0_410001'),
      expense_account_id: ref('account.account', 'account_account_template_0_511301'),
      receivable_account_id: ref('account.account', 'account_account_template_0_112001'),
      payable_account_id: ref('account.account', 'account_account_template_0_211001'),
      account_stock_valuation_id: ref('account.account', 'account_account_template_0_113101'),
    },
    accounts: {
      // _get_cr_account_account, template_cr.py:36-41
      account_account_template_0_113101: {
        account_stock_expense_id: ref('account.account', 'account_account_template_0_511302'),
        account_stock_variation_id: ref('account.account', 'account_account_template_0_520001'),
      },
    },
  };
  assertCrTemplateTargets(defaults, accounts, taxes, taxGroups);
  assertCrDefaultTaxTypes(defaults, taxes);
  return defaults;
}

function assertCrTemplateTargets(
  defaults: CrChartTemplateDefaults,
  accounts: readonly CrAccountBundleRow[],
  taxes: readonly CrTaxBundleRow[],
  taxGroups: readonly CrTaxGroupBundleRow[],
): void {
  // base.cr has no CR bundle row of its own; the CR tax group declares it.
  const known: Readonly<Record<CrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: CrTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new CrDataError(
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

/**
 * Odoo's company constraint (company.py:455-460): the default sale tax must be
 * type_tax_use 'sale' and the default purchase tax 'purchase'.
 */
export function assertCrDefaultTaxTypes(
  defaults: CrChartTemplateDefaults,
  taxes: readonly CrTaxBundleRow[],
): void {
  const byXmlid = new Map(taxes.map((tax) => [tax.xmlid, tax]));
  for (const [field, expected] of [
    ['account_sale_tax_id', 'sale'],
    ['account_purchase_tax_id', 'purchase'],
  ] as const) {
    const value = defaults.company[field];
    if (value?.kind !== 'ref') continue;
    const tax = byXmlid.get(value.xmlid);
    if (tax && tax.typeTaxUse !== expected) {
      throw new CrDataError(
        'default_tax_type_mismatch',
        `default_tax_type_mismatch: ${field} ${tax.xmlid} has type_tax_use ${tax.typeTaxUse}, expected ${expected}`,
      );
    }
  }
}
