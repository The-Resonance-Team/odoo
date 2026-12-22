import {
  MR_ACCOUNTS,
  MR_TAXES,
  MR_TAX_GROUPS,
  type MrAccountBundleRow,
  type MrTaxBundleRow,
  type MrTaxGroupBundleRow,
  type MrTranslatedText,
} from './bundle';
import { MrLoadError } from './errors';

/**
 * Chart-template defaults of l10n_mr template_mr.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company (the Company/CompanyAccount sidecars) and
 * account.account rows. Keys are the Prisma field names of those rows; the
 * Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_mr_res_company by self.env.company.id
 * (l10n_mr/models/template_mr.py:17); the mapping targets the company being
 * loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: MrTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: MrTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type MrTemplateFieldValues = Readonly<Record<string, MrTemplateDefaultValue>>;

/**
 * The MR template defaults. `company` applies to the loaded company;
 * `accounts` is keyed by the configured account xmlid.
 */
export interface MrChartTemplateDefaults {
  /** `_get_mr_template_data` `code_digits`: account codes are padded to 8. */
  readonly codeDigits: string;
  /** `_get_mr_res_company` (template_mr.py:17-31). */
  readonly company: MrTemplateFieldValues;
  /** `_get_mr_account_account` (template_mr.py:36-50), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, MrTemplateFieldValues>>;
}

/** `code_digits` of `_get_mr_template_data` (template_mr.py:8-12). */
export const MR_CODE_DIGITS = 8;

const literal = (value: string | boolean): MrTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: MrTemplateRefModel, xmlid: string): MrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The account code Odoo stores for an l10n_mr template account.
 *
 * account.chart.template writes
 * `f'{values["code"]:<0{int(template_data.get("code_digits", 6))}}'`
 * (account/models/chart_template.py:452-454): left-aligned, zero-filled to
 * code_digits. l10n_mr sets code_digits 8, and its account CSV has no active
 * column, so every row is active and padded; a code already 8 characters (or
 * longer) is unchanged.
 */
export function mrAccountCode(code: string): string {
  return code.padEnd(MR_CODE_DIGITS, '0');
}

/**
 * Every default of template_mr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped MR bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function mrChartTemplateDefaults(
  accounts: readonly MrAccountBundleRow[] = MR_ACCOUNTS,
  taxes: readonly MrTaxBundleRow[] = MR_TAXES,
  taxGroups: readonly MrTaxGroupBundleRow[] = MR_TAX_GROUPS,
): MrChartTemplateDefaults {
  const defaults: MrChartTemplateDefaults = {
    codeDigits: '8',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.mr'),
      bankAccountCodePrefix: literal('5500'),
      cashAccountCodePrefix: literal('5600'),
      transferAccountCodePrefix: literal('58'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'mr_7780'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'mr_6780'),
      accountSaleTaxId: ref('account.tax', 'vat_out_10_16'),
      accountPurchaseTaxId: ref('account.tax', 'vat_in_60_16'),
      expenseAccountId: ref('account.account', 'mr_6000'),
      incomeAccountId: ref('account.account', 'mr_7000'),
      receivableAccountId: ref('account.account', 'mr_4150'),
      payableAccountId: ref('account.account', 'mr_4050'),
    },
    accounts: {
      mr_210681: depreciation('mr_2811'),
      mr_2120: depreciation('mr_2812'),
      mr_21205: depreciation('mr_2812'),
      mr_21208: depreciation('mr_2813'),
      mr_2122: depreciation('mr_28122'),
      mr_2125: depreciation('mr_28125'),
      mr_2140: depreciation('mr_2814'),
      mr_2150: depreciation('mr_2815'),
      mr_2160: depreciation('mr_2816'),
      mr_2170: depreciation('mr_2817'),
      mr_2180: depreciation('mr_2818'),
      mr_2181: depreciation('mr_28181'),
      mr_2182: depreciation('mr_28182'),
      mr_2183: depreciation('mr_28183'),
      mr_2200: depreciation('mr_2820'),
    },
  };
  assertMrTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function depreciation(depreciationAccountXmlid: string): MrTemplateFieldValues {
  return {
    assetDepreciationAccountId: ref('account.account', depreciationAccountXmlid),
    assetExpenseAccountId: ref('account.account', 'mr_68012'),
  };
}

function assertMrTemplateTargets(
  defaults: MrChartTemplateDefaults,
  accounts: readonly MrAccountBundleRow[],
  taxes: readonly MrTaxBundleRow[],
  taxGroups: readonly MrTaxGroupBundleRow[],
): void {
  // base.mr has no MR bundle row of its own; the tax groups declare the MR
  // country (their country_id is base.mr), so their codes are the evidence.
  const known: Readonly<Record<MrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visitRef = (where: string, value: MrTemplateDefaultValue): void => {
    if (value.kind !== 'ref') return;
    if (!known[value.model].has(value.xmlid)) {
      throw new MrLoadError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${where} -> ${value.model} ${value.xmlid}`,
      );
    }
  };
  const visitFields = (where: string, fields: MrTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) visitRef(`${where}.${field}`, value);
  };
  visitFields('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    // The key is the account whose defaults are configured, so it must exist too.
    visitRef(`account.${xmlid}`, ref('account.account', xmlid));
    visitFields(`account.${xmlid}`, fields);
  }
}
