import {
  UZ_ACCOUNTS,
  UZ_TAX_GROUPS,
  UZ_TAXES,
  type UzAccountBundleRow,
  type UzTaxBundleRow,
  type UzTaxGroupBundleRow,
  type UzTranslatedText,
} from './bundle';
import { UzLoadError } from './errors';

/**
 * Chart-template defaults of l10n_uz template_uz.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars) and to
 * account.account/account.tax rows. Keys are the Prisma field names of those
 * rows; the Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_uz_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type UzTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type UzTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: UzTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: UzTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type UzTemplateFieldValues = Readonly<Record<string, UzTemplateDefaultValue>>;

/** The UZ template defaults; `company` applies to the loaded company. */
export interface UzChartTemplateDefaults {
  /** `_get_uz_template_data` `code_digits`: account codes are padded to 4. */
  readonly codeDigits: number;
  /** `_get_uz_res_company` (template_uz.py:17-34). */
  readonly company: UzTemplateFieldValues;
}

const literal = (value: string | boolean): UzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: UzTemplateRefModel, xmlid: string): UzTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_uz.py (35 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped UZ bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function uzChartTemplateDefaults(
  accounts: readonly UzAccountBundleRow[] = UZ_ACCOUNTS,
  taxes: readonly UzTaxBundleRow[] = UZ_TAXES,
  taxGroups: readonly UzTaxGroupBundleRow[] = UZ_TAX_GROUPS,
): UzChartTemplateDefaults {
  const defaults: UzChartTemplateDefaults = {
    // _get_uz_template_data, template_uz.py:8-12.
    codeDigits: 4,
    company: {
      accountFiscalCountryId: ref('res.country', 'base.uz'),
      accountJournalSuspenseAccountId: ref('account.account', 'uz5120'),
      accountSaleTaxId: ref('account.tax', 'l10n_uz_tax_sale_12'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_uz_tax_purchase_12'),
      bankAccountCodePrefix: literal('511'),
      cashAccountCodePrefix: literal('501'),
      deferredExpenseAccountId: ref('account.account', 'uz3290'),
      deferredRevenueAccountId: ref('account.account', 'uz6230'),
      expenseAccountId: ref('account.account', 'uz9120'),
      incomeAccountId: ref('account.account', 'uz9020'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'uz9620'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'uz9540'),
      receivableAccountId: ref('account.account', 'uz4010'),
      payableAccountId: ref('account.account', 'uz6010'),
      transferAccountId: ref('account.account', 'uz5710'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'uz9050'),
    },
  };
  assertUzTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertUzTemplateTargets(
  defaults: UzChartTemplateDefaults,
  accounts: readonly UzAccountBundleRow[],
  taxes: readonly UzTaxBundleRow[],
  taxGroups: readonly UzTaxGroupBundleRow[],
): void {
  // The tax groups declare the UZ country (their country_id is base.uz), so
  // their codes are the evidence for a res.country reference.
  const known: Readonly<Record<UzTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new UzLoadError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
