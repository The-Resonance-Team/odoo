import {
  LB_ACCOUNTS,
  LB_TAX_GROUPS,
  type LbAccountBundleRow,
  type LbTaxGroupBundleRow,
} from './bundle';
import { LbLocalizationError } from './errors';

/**
 * _get_lb_template_data (l10n_lb_account/models/template_lb.py:10-14):
 * account codes are padded to six digits.
 */
export const LB_TEMPLATE_CODE_DIGITS = '6';

/** A template default's target model, referenced by its Odoo xmlid. */
export type LbTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type LbTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: LbTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type LbTemplateFieldValues = Readonly<Record<string, LbTemplateDefaultValue>>;

/**
 * The Lebanon template defaults. Keys are the Prisma field names on the row
 * that stores them; the Odoo source name is the snake_case form of the same
 * field. Every company field lives on CompanyAccount except
 * stockAccountProductionCostId, which mrp_account stores on CompanyMrpAccount,
 * and deferredExpenseAccountId/deferredRevenueAccountId, which no pinned
 * schema table has a column for.
 */
export interface LbChartTemplateDefaults {
  /** _get_lb_template_data code_digits. */
  readonly codeDigits: string;
  /** _get_leb_res_company (template_lb.py:16-41), keyed by company field. */
  readonly company: LbTemplateFieldValues;
}

const literal = (value: string | boolean): LbTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const account = (xmlid: string): LbTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

const country = (xmlid: string): LbTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

/**
 * Every default of template_lb.py. The bundle arguments exist for the
 * fail-closed check: with the shipped LB bundle every target resolves, and a
 * bundle missing one throws a typed unknown_template_default_target instead of
 * returning a dangling default.
 * Source: l10n_lb_account/models/template_lb.py:10-41.
 */
export function lbChartTemplateDefaults(
  accounts: readonly LbAccountBundleRow[] = LB_ACCOUNTS,
  taxGroups: readonly LbTaxGroupBundleRow[] = LB_TAX_GROUPS,
): LbChartTemplateDefaults {
  const defaults: LbChartTemplateDefaults = {
    codeDigits: LB_TEMPLATE_CODE_DIGITS,
    company: {
      accountFiscalCountryId: country('base.lb'),
      bankAccountCodePrefix: literal('5121'),
      cashAccountCodePrefix: literal('5300'),
      transferAccountCodePrefix: literal('5400'),
      accountDefaultPosReceivableAccountId: account('lb_account_413003'),
      incomeCurrencyExchangeAccountId: account('lb_account_775100'),
      expenseCurrencyExchangeAccountId: account('lb_account_675100'),
      accountJournalSuspenseAccountId: account('lb_account_540002'),
      accountJournalEarlyPayDiscountLossAccountId: account('lb_account_709001'),
      accountJournalEarlyPayDiscountGainAccountId: account('lb_account_778001'),
      defaultCashDifferenceIncomeAccountId: account('lb_account_701000'),
      defaultCashDifferenceExpenseAccountId: account('lb_account_601101'),
      deferredExpenseAccountId: account('lb_account_472001'),
      deferredRevenueAccountId: account('lb_account_473001'),
      expenseAccountId: account('lb_account_601101'),
      incomeAccountId: account('lb_account_701000'),
      receivableAccountId: account('lb_account_413004'),
      payableAccountId: account('lb_account_403501'),
      accountStockValuationId: account('lb_account_370001'),
      stockAccountProductionCostId: account('lb_account_370004'),
    },
  };
  assertLbTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertLbTemplateTargets(
  defaults: LbChartTemplateDefaults,
  accounts: readonly LbAccountBundleRow[],
  taxGroups: readonly LbTaxGroupBundleRow[],
): void {
  // There is no country bundle row: the tax groups declare base.lb, so their
  // country codes are the evidence that the country target exists.
  const known: Readonly<Record<LbTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref' || known[value.model].has(value.xmlid)) continue;
    throw new LbLocalizationError(
      'unknown_template_default_target',
      `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
    );
  }
}
