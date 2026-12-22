import { ZA_ACCOUNTS, ZA_TAX_GROUPS, ZA_TAXES } from './bundle';
import { ZaTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_za models/template_za.py as pure data.
 *
 * The mapping is what a caller applies to res.company (the Company/
 * CompanyAccount sidecars): keys are the target field names and values are
 * literals or xmlid references. Odoo keys _get_za_res_company by
 * self.env.company.id; the mapping targets the company being loaded, so the id
 * is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type ZaTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type ZaTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: ZaTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type ZaTemplateFieldValues = Readonly<Record<string, ZaTemplateDefaultValue>>;

/** The ZA template defaults: code_digits plus the res.company mapping. */
export interface ZaChartTemplateDefaults {
  /** `_get_za_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_za_res_company` (template_za.py:16-37). */
  readonly company: ZaTemplateFieldValues;
}

const literal = (value: string | boolean): ZaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: ZaTemplateRefModel, xmlid: string): ZaTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_za.py: `code_digits` from
 * `_get_za_template_data` (template_za.py:10-14) and the res.company values
 * of `_get_za_res_company` (template_za.py:16-37).
 *
 * The bundle arguments exist for the fail-closed check: with the shipped ZA
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function zaChartTemplateDefaults(
  accounts: readonly { readonly xmlid: string }[] = ZA_ACCOUNTS,
  taxes: readonly { readonly xmlid: string }[] = ZA_TAXES,
  taxGroups: readonly { readonly countryCode: string }[] = ZA_TAX_GROUPS,
): ZaChartTemplateDefaults {
  const defaults: ZaChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.za'),
      bankAccountCodePrefix: literal('1200'),
      cashAccountCodePrefix: literal('1250'),
      transferAccountCodePrefix: literal('1010'),
      accountDefaultPosReceivableAccountId: ref('account.account', '110030'),
      incomeCurrencyExchangeAccountId: ref('account.account', '500100'),
      expenseCurrencyExchangeAccountId: ref('account.account', '610340'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', '500110'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', '610460'),
      accountSaleTaxId: ref('account.tax', 'ST1'),
      accountPurchaseTaxId: ref('account.tax', 'PT15'),
      expenseAccountId: ref('account.account', '600010'),
      incomeAccountId: ref('account.account', '500010'),
      receivableAccountId: ref('account.account', '110010'),
      payableAccountId: ref('account.account', '220010'),
      accountStockValuationId: ref('account.account', '100020'),
    },
  };
  assertZaTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertZaTemplateTargets(
  defaults: ZaChartTemplateDefaults,
  accounts: readonly { readonly xmlid: string }[],
  taxes: readonly { readonly xmlid: string }[],
  taxGroups: readonly { readonly countryCode: string }[],
): void {
  // base.za has no ZA bundle row of its own; the tax groups declare the ZA
  // country (their country_id is base.za), so their codes are the evidence.
  const known: Readonly<Record<ZaTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new ZaTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
