import {
  BG_ACCOUNTS,
  BG_TAX_GROUPS,
  BG_TAXES,
  type BgAccountBundleRow,
  type BgTaxBundleRow,
  type BgTaxGroupBundleRow,
} from './bundle';
import { BgError } from './errors';

/**
 * Chart-template defaults of l10n_bg models/template_bg.py as pure data.
 *
 * The loader remains the only writer in Odoo: this module exposes the mapping a
 * caller applies to the loaded company (res.company / CompanyAccount sidecar).
 * Keys are Prisma field names; the Odoo source name is their snake_case form.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type BgTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type BgTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | {
      readonly kind: 'ref';
      readonly model: BgTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type BgTemplateFieldValues = Readonly<Record<string, BgTemplateDefaultValue>>;

export interface BgChartTemplateDefaults {
  /** `_get_bg_template_data` `code_digits`: account codes have 6 digits. */
  readonly codeDigits: string;
  /** `_get_bg_res_company`, applied to the loaded company. */
  readonly company: BgTemplateFieldValues;
}

const literal = (value: string): BgTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: BgTemplateRefModel, xmlid: string): BgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_bg.py:9-35 (template_bg.py:12 code_digits,
 * :19-33 the company mapping). Odoo keys the company mapping by
 * self.env.company.id; the mapping targets the company being loaded, so the id
 * is the caller's.
 *
 * The bundle arguments exist for the fail-closed check: with the shipped BG
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function bgChartTemplateDefaults(
  accounts: readonly BgAccountBundleRow[] = BG_ACCOUNTS,
  taxes: readonly BgTaxBundleRow[] = BG_TAXES,
  taxGroups: readonly BgTaxGroupBundleRow[] = BG_TAX_GROUPS,
): BgChartTemplateDefaults {
  const defaults: BgChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.bg'),
      bankAccountCodePrefix: literal('503'),
      cashAccountCodePrefix: literal('501'),
      transferAccountCodePrefix: literal('430'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_bg_624'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_bg_624'),
      accountSaleTaxId: ref('account.tax', 'l10n_bg_sale_vat_20'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_bg_purchase_vat_20_ftc'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_bg_4111'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_bg_791001'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_bg_691001'),
      expenseAccountId: ref('account.account', 'l10n_bg_601'),
      incomeAccountId: ref('account.account', 'l10n_bg_701'),
      receivableAccountId: ref('account.account', 'l10n_bg_411'),
      payableAccountId: ref('account.account', 'l10n_bg_401'),
    },
  };
  assertBgTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertBgTemplateTargets(
  defaults: BgChartTemplateDefaults,
  accounts: readonly BgAccountBundleRow[],
  taxes: readonly BgTaxBundleRow[],
  taxGroups: readonly BgTaxGroupBundleRow[],
): void {
  // base.bg has no bundle row of its own; the tax groups declare the BG
  // country (their countryCode is BG), so they are the evidence.
  const known: Readonly<Record<BgTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new BgError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
