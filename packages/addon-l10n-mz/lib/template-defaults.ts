import {
  MZ_ACCOUNTS,
  MZ_TAX_GROUPS,
  MZ_TAXES,
  type MzAccountBundleRow,
  type MzTaxBundleRow,
  type MzTaxGroupBundleRow,
  type MzTranslatedText,
} from './bundle';
import { MzDataError } from './errors';

/**
 * Chart-template defaults of l10n_mz models/template_mz.py as pure data.
 *
 * The mapping is what a loader applies to the loaded res.company row; keys are
 * the Odoo field names (the snake_case form of the Prisma columns a loader
 * would write). _get_mz_res_company keys the mapping by self.env.company.id
 * (template_mz.py:18); this module targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: MzTranslatedText }
  | { readonly kind: 'ref'; readonly model: MzTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MzTemplateFieldValues = Readonly<Record<string, MzTemplateDefaultValue>>;

export interface MzChartTemplateDefaults {
  /** _get_mz_template_data code_digits (template_mz.py:9-13): account codes are padded to 7. */
  readonly codeDigits: string;
  /** _get_mz_res_company (template_mz.py:15-35). */
  readonly company: MzTemplateFieldValues;
}

const literal = (value: string | boolean): MzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: MzTemplateRefModel, xmlid: string): MzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mz.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped MZ bundle every target
 * resolves, and a bundle missing one throws a typed
 * unknown_template_default_target instead of returning a dangling default.
 */
export function mzChartTemplateDefaults(
  accounts: readonly MzAccountBundleRow[] = MZ_ACCOUNTS,
  taxes: readonly MzTaxBundleRow[] = MZ_TAXES,
  taxGroups: readonly MzTaxGroupBundleRow[] = MZ_TAX_GROUPS,
): MzChartTemplateDefaults {
  const defaults: MzChartTemplateDefaults = {
    codeDigits: '7',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.mz'),
      bankAccountCodePrefix: literal('12'),
      cashAccountCodePrefix: literal('11'),
      transferAccountCodePrefix: literal('456'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_mz_account_413'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_mz_account_7841'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_mz_account_6941'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_mz_account_695'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_mz_account_785'),
      accountSaleTaxId: ref('account.tax', 'vat_sale_16'),
      accountPurchaseTaxId: ref('account.tax', 'vat_purch_16_inventories'),
      expenseAccountId: ref('account.account', 'l10n_mz_account_61161'),
      incomeAccountId: ref('account.account', 'l10n_mz_account_711'),
      receivableAccountId: ref('account.account', 'l10n_mz_account_411'),
      payableAccountId: ref('account.account', 'l10n_mz_account_421'),
    },
  };
  assertMzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMzTemplateTargets(
  defaults: MzChartTemplateDefaults,
  accounts: readonly MzAccountBundleRow[],
  taxes: readonly MzTaxBundleRow[],
  taxGroups: readonly MzTaxGroupBundleRow[],
): void {
  // base.mz has no MZ bundle row of its own; the tax groups declare the MZ
  // country (their country_id is base.mz), so their codes are the evidence.
  const known: Readonly<Record<MzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new MzDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
