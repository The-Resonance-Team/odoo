import {
  HR_ACCOUNTS,
  HR_TAX_GROUPS,
  HR_TAXES,
  type HrAccountBundleRow,
  type HrTaxBundleRow,
  type HrTaxGroupBundleRow,
  type HrTranslatedText,
} from './bundle';
import { HrLoadError } from './errors';

/**
 * Chart-template defaults of l10n_hr template_hr.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to the company being loaded. Keys are the Prisma field names
 * of the account sidecars; the Odoo source name is the snake_case form of the
 * same field.
 *
 * _get_hr_res_company keys the mapping by self.env.company.id
 * (template_hr.py:15-33); the mapping targets the company being loaded, so the
 * id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type HrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type HrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: HrTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: HrTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type HrTemplateFieldValues = Readonly<Record<string, HrTemplateDefaultValue>>;

/** The HR template defaults; the addon defines no account or journal defaults. */
export interface HrChartTemplateDefaults {
  /** _get_hr_template_data code_digits (template_hr.py:9-13): codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_hr_res_company (template_hr.py:15-33), keyed by the loaded company's id. */
  readonly company: HrTemplateFieldValues;
}

const literal = (value: string | boolean): HrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: HrTemplateRefModel, xmlid: string): HrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_hr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped HR bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function hrChartTemplateDefaults(
  accounts: readonly HrAccountBundleRow[] = HR_ACCOUNTS,
  taxes: readonly HrTaxBundleRow[] = HR_TAXES,
  taxGroups: readonly HrTaxGroupBundleRow[] = HR_TAX_GROUPS,
): HrChartTemplateDefaults {
  const defaults: HrChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.hr'),
      bankAccountCodePrefix: literal('100'),
      cashAccountCodePrefix: literal('102'),
      transferAccountCodePrefix: literal('1009'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'hr_120100'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'hr_772000'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'hr_475000'),
      accountSaleTaxId: ref('account.tax', 'VAT_S_IN_ROC_25'),
      accountPurchaseTaxId: ref('account.tax', 'VAT_P_IN_ROC_25'),
      expenseAccountId: ref('account.account', 'hr_400000'),
      incomeAccountId: ref('account.account', 'hr_750000'),
      receivableAccountId: ref('account.account', 'hr_120000'),
      payableAccountId: ref('account.account', 'hr_220000'),
    },
  };
  assertHrTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertHrTemplateTargets(
  defaults: HrChartTemplateDefaults,
  accounts: readonly HrAccountBundleRow[],
  taxes: readonly HrTaxBundleRow[],
  taxGroups: readonly HrTaxGroupBundleRow[],
): void {
  // base.hr has no HR bundle row of its own; the tax groups declare the HR
  // country (their country_id is base.hr), so their codes are the evidence.
  const known: Readonly<Record<HrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode === null ? [] : [`base.${row.countryCode.toLowerCase()}`],
      ),
    ),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new HrLoadError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
