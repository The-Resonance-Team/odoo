import { MT_ACCOUNTS, MT_TAXES, MT_TAX_GROUPS } from './bundle';
import type { MtAccountBundleRow, MtTaxBundleRow, MtTaxGroupBundleRow } from './bundle';
import { MtDataError } from './errors';

/**
 * Chart-template defaults of l10n_mt template_mt.py as pure data.
 *
 * Odoo entry point: manifest 'auto_install': ['account'], template code 'mt'.
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the CompanyAccount row of the loaded company. Keys are the
 * Prisma field names of that row; the Odoo source name is the snake_case form
 * of the same field.
 *
 * Odoo keys _get_mt_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MtTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | {
      readonly kind: 'ref';
      readonly model: MtTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type MtTemplateFieldValues = Readonly<Record<string, MtTemplateDefaultValue>>;

export interface MtChartTemplateDefaults {
  /** `_get_mt_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_mt_res_company` fields of the loaded company. */
  readonly company: MtTemplateFieldValues;
}

const literal = (value: string): MtTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: MtTemplateRefModel, xmlid: string): MtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_mt.py:9-33 with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped MT bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function mtChartTemplateDefaults(
  accounts: readonly MtAccountBundleRow[] = MT_ACCOUNTS,
  taxes: readonly MtTaxBundleRow[] = MT_TAXES,
  taxGroups: readonly MtTaxGroupBundleRow[] = MT_TAX_GROUPS,
): MtChartTemplateDefaults {
  const defaults: MtChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.mt'),
      bankAccountCodePrefix: literal('2150'),
      cashAccountCodePrefix: literal('2155'),
      transferAccountCodePrefix: literal('2300'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'mt_2040'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'mt_5400'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'mt_5540'),
      accountSaleTaxId: ref('account.tax', 'VAT_S_IN_MT_18_G'),
      accountPurchaseTaxId: ref('account.tax', 'VAT_P_IN_MT_18_G'),
      expenseAccountId: ref('account.account', 'mt_5550'),
      incomeAccountId: ref('account.account', 'mt_5000'),
      receivableAccountId: ref('account.account', 'mt_2050'),
      payableAccountId: ref('account.account', 'mt_3100'),
    },
  };
  assertMtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMtTemplateTargets(
  defaults: MtChartTemplateDefaults,
  accounts: readonly MtAccountBundleRow[],
  taxes: readonly MtTaxBundleRow[],
  taxGroups: readonly MtTaxGroupBundleRow[],
): void {
  // base.mt has no MT bundle row of its own; the tax groups declare the MT
  // country (their country_id is base.mt), so their codes are the evidence.
  const known: Readonly<Record<MtTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new MtDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
