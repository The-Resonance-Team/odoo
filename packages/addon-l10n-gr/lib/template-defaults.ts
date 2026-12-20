import {
  GR_ACCOUNTS,
  GR_TAX_GROUPS,
  GR_TAXES,
  type GrAccountBundleRow,
  type GrTaxBundleRow,
  type GrTaxGroupBundleRow,
} from './bundle';
import { GrDataError } from './errors';

/**
 * Chart-template defaults of l10n_gr models/template_gr.py as pure data.
 *
 * Odoo's chart loader applies these to the company being loaded (the mapping
 * is keyed by self.env.company.id at template_gr.py:18, so the id is the
 * caller's). Keys are the Prisma field names of the account-sidecar rows; the
 * Odoo source name is the snake_case form of the same field.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type GrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type GrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: GrTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type GrTemplateFieldValues = Readonly<Record<string, GrTemplateDefaultValue>>;

export interface GrChartTemplateDefaults {
  /** `_get_gr_template_data` `code_digits` (template_gr.py:12): 6-digit account codes. */
  readonly codeDigits: string;
  /** `_get_gr_res_company` (template_gr.py:18-36). */
  readonly company: GrTemplateFieldValues;
}

const literal = (value: string): GrTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: GrTemplateRefModel, xmlid: string): GrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_gr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped Greek bundle every target
 * resolves, and a bundle missing one throws `unknown_template_default_target`
 * instead of returning a dangling default.
 */
export function grChartTemplateDefaults(
  accounts: readonly GrAccountBundleRow[] = GR_ACCOUNTS,
  taxes: readonly GrTaxBundleRow[] = GR_TAXES,
  taxGroups: readonly GrTaxGroupBundleRow[] = GR_TAX_GROUPS,
): GrChartTemplateDefaults {
  const defaults: GrChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.gr'),
      bankAccountCodePrefix: literal('38.00.0'),
      cashAccountCodePrefix: literal('38.00.0'),
      transferAccountCodePrefix: literal('38.00.0'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_gr_38_01'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_gr_73_01_01'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_gr_62_01_01'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_gr_64_12_01'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_gr_70_01_03'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_gr_71_06'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_gr_64_14'),
      accountSaleTaxId: ref('account.tax', 'l10n_gr_tax_s24_G'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_gr_tax_p24_G'),
      expenseAccountId: ref('account.account', 'l10n_gr_64_01_01_01'),
      incomeAccountId: ref('account.account', 'l10n_gr_70_01_01'),
      receivableAccountId: ref('account.account', 'l10n_gr_30_01_01_01'),
      payableAccountId: ref('account.account', 'l10n_gr_50_01_01'),
    },
  };
  assertGrTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertGrTemplateTargets(
  defaults: GrChartTemplateDefaults,
  accounts: readonly GrAccountBundleRow[],
  taxes: readonly GrTaxBundleRow[],
  taxGroups: readonly GrTaxGroupBundleRow[],
): void {
  // base.gr has no Greek bundle row of its own; the tax groups declare the
  // Greek country (their country_id is base.gr), so their codes are the evidence.
  const known: Readonly<Record<GrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new GrDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
