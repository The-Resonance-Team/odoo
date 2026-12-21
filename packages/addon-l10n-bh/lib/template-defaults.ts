import type { BhAccountBundleRow, BhTaxGroupBundleRow, BhTranslatedText } from './bundle';
import { BH_ACCOUNTS, BH_TAX_GROUPS } from './bundle';
import { BhDataError } from './errors';

/**
 * Chart-template defaults of l10n_bh template_bh.py as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies to res.company when it loads the `bh`
 * template. Keys are the camelCase form of the Odoo field names (the
 * repository's Prisma field naming); references are the template xmlids, never
 * database ids.
 *
 * `_get_bh_template_data` (template_bh.py:8-12) is `codeDigits`.
 * `_get_bh_res_company` (template_bh.py:14-39) is the `company` mapping.
 * The addon has no account or journal template methods, so no account/journal
 * defaults are represented.
 */

/** The only chart template of this addon. */
export type BhChartCode = 'bh';

/** The model of a template reference, named by its Odoo xmlid. */
export type BhTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type BhTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: BhTranslatedText }
  | { readonly kind: 'ref'; readonly model: BhTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type BhTemplateFieldValues = Readonly<Record<string, BhTemplateDefaultValue>>;

/** The Bahrain chart template's declarative defaults. */
export interface BhChartTemplate {
  readonly code: BhChartCode;
  /** `_get_bh_template_data`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_bh_res_company` values, keyed by the company the loader targets. */
  readonly company: BhTemplateFieldValues;
}

const ref = (model: BhTemplateRefModel, xmlid: string): BhTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The Bahrain template defaults (template_bh.py:8-39). The bundle arguments
 * exist for the fail-closed check: with the shipped BH bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function bhChartTemplateDefaults(
  accounts: readonly BhAccountBundleRow[] = BH_ACCOUNTS,
  taxGroups: readonly BhTaxGroupBundleRow[] = BH_TAX_GROUPS,
): BhChartTemplate {
  const template: BhChartTemplate = {
    code: 'bh',
    // template_bh.py:8-12
    codeDigits: '6',
    company: {
      // template_bh.py:18
      accountFiscalCountryId: ref('res.country', 'base.bh'),
      // template_bh.py:19-21
      bankAccountCodePrefix: { kind: 'literal', value: '1000' },
      cashAccountCodePrefix: { kind: 'literal', value: '1009' },
      transferAccountCodePrefix: { kind: 'literal', value: '1001' },
      // template_bh.py:22-37
      accountDefaultPosReceivableAccountId: ref('account.account', 'bh_account_100202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'bh_account_400301'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'bh_account_500903'),
      accountJournalSuspenseAccountId: ref('account.account', 'bh_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'bh_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'bh_account_400304'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'bh_account_400302'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'bh_account_500909'),
      deferredExpenseAccountId: ref('account.account', 'bh_account_100416'),
      deferredRevenueAccountId: ref('account.account', 'bh_account_200401'),
      expenseAccountId: ref('account.account', 'bh_account_500101'),
      incomeAccountId: ref('account.account', 'bh_account_400101'),
      receivableAccountId: ref('account.account', 'bh_account_100201'),
      payableAccountId: ref('account.account', 'bh_account_200101'),
      accountStockValuationId: ref('account.account', 'bh_account_100502'),
      stockAccountProductionCostId: ref('account.account', 'bh_account_100505'),
    },
  };
  assertBhTemplateTargets(template, accounts, taxGroups);
  return template;
}

function assertBhTemplateTargets(
  template: BhChartTemplate,
  accounts: readonly BhAccountBundleRow[],
  taxGroups: readonly BhTaxGroupBundleRow[],
): void {
  // base.bh has no BH bundle row of its own; the tax groups declare the BH
  // country (account.tax.group-bh.csv country_id base.bh), so their codes are
  // the evidence.
  const known: Readonly<Record<BhTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(template.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new BhDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${template.code}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
