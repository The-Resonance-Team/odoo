import {
  DZ_ACCOUNTS,
  DZ_TAX_GROUPS,
  DZ_TAXES,
  type DzAccountBundleRow,
  type DzTaxBundleRow,
  type DzTaxGroupBundleRow,
} from './bundle';
import { DZ_CODE_DIGITS } from './account-code';
import { DzError } from './errors';

/**
 * Chart-template defaults of l10n_dz template_dz.py as pure data.
 *
 * Keys are the Prisma field names of the target rows (the camelCase form of
 * the Odoo field name); no loader exists yet, so this mapping only documents
 * what a loader would write. Odoo keys _get_dz_res_company by
 * self.env.company.id (template_dz.py:18); the mapping targets the company
 * being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type DzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type DzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: DzTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type DzTemplateFieldValues = Readonly<Record<string, DzTemplateDefaultValue>>;

/**
 * The DZ template defaults: code digits, company fields and account fields.
 * l10n_dz declares no journal defaults.
 */
export interface DzChartTemplateDefaults {
  /**
   * _get_dz_template_data code_digits: the integer 6, so account codes are
   * padded to six digits (see dzAccountCode).
   */
  readonly codeDigits: number;
  /** _get_dz_res_company (template_dz.py:15-39). */
  readonly company: DzTemplateFieldValues;
  /** _get_dz_account_account, keyed by account xmlid (template_dz.py:41-48). */
  readonly accounts: Readonly<Record<string, DzTemplateFieldValues>>;
}

const literal = (value: string | boolean): DzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: DzTemplateRefModel, xmlid: string): DzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_dz.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped DZ bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function dzChartTemplateDefaults(
  accounts: readonly DzAccountBundleRow[] = DZ_ACCOUNTS,
  taxes: readonly DzTaxBundleRow[] = DZ_TAXES,
  taxGroups: readonly DzTaxGroupBundleRow[] = DZ_TAX_GROUPS,
): DzChartTemplateDefaults {
  const defaults: DzChartTemplateDefaults = {
    codeDigits: DZ_CODE_DIGITS,
    company: {
      displayInvoiceAmountTotalWords: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.dz'),
      bankAccountCodePrefix: literal('512'),
      cashAccountCodePrefix: literal('53'),
      transferAccountCodePrefix: literal('58'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_dz_412'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_dz_766'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_dz_666'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_dz_709'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_dz_609'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_dz_758'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_dz_657'),
      accountSaleTaxId: ref('account.tax', 'l10n_dz_vat_sale_19_prod'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_dz_vat_purchase_19'),
      expenseAccountId: ref('account.account', 'l10n_dz_600'),
      incomeAccountId: ref('account.account', 'l10n_dz_700'),
      receivableAccountId: ref('account.account', 'l10n_dz_413'),
      payableAccountId: ref('account.account', 'l10n_dz_401'),
      accountStockValuationId: ref('account.account', 'l10n_dz_31'),
    },
    accounts: {
      l10n_dz_31: {
        accountStockExpenseId: ref('account.account', 'l10n_dz_601'),
        accountStockVariationId: ref('account.account', 'l10n_dz_603'),
      },
    },
  };
  assertDzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertDzTemplateTargets(
  defaults: DzChartTemplateDefaults,
  accounts: readonly DzAccountBundleRow[],
  taxes: readonly DzTaxBundleRow[],
  taxGroups: readonly DzTaxGroupBundleRow[],
): void {
  // base.dz has no bundle row of its own; the tax groups declare the DZ
  // country (their country_id is base.dz), so their codes are the evidence.
  const known: Readonly<Record<DzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: DzTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new DzError(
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
