import {
  ET_ACCOUNTS,
  ET_TAX_GROUPS,
  ET_TAXES,
  type EtAccountBundleRow,
  type EtTaxBundleRow,
  type EtTaxGroupBundleRow,
} from './bundle';
import { EtDataError } from './errors';

/**
 * Chart-template defaults of l10n_et template_et.py as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies to res.company when it loads the `et`
 * template. Keys are the Odoo field names in their Prisma camelCase form; the
 * Odoo source name is the snake_case form except where the doc says otherwise.
 * References are template xmlids, never database ids.
 *
 * `_get_et_template_data` (template_et.py:9-13) is `codeDigits`.
 * `_get_et_res_company` (template_et.py:15-35) is the `company` mapping; Odoo
 * keys it by self.env.company.id, so the id belongs to the caller.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type EtTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type EtTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: EtTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type EtTemplateFieldValues = Readonly<Record<string, EtTemplateDefaultValue>>;

/** The ET chart template's declarative defaults. */
export interface EtChartTemplateDefaults {
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_et_res_company` values for the company being loaded. */
  readonly company: EtTemplateFieldValues;
}

const literal = (value: string | boolean): EtTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: EtTemplateRefModel, xmlid: string): EtTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The `et` template defaults. The bundle arguments exist for the fail-closed
 * check: with the shipped ET bundle every target resolves, and a bundle
 * missing one throws a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function etChartTemplateDefaults(
  accounts: readonly EtAccountBundleRow[] = ET_ACCOUNTS,
  taxes: readonly EtTaxBundleRow[] = ET_TAXES,
  taxGroups: readonly EtTaxGroupBundleRow[] = ET_TAX_GROUPS,
): EtChartTemplateDefaults {
  const defaults: EtChartTemplateDefaults = {
    // template_et.py:12
    codeDigits: '6',
    company: {
      // template_et.py:19-33, in source order.
      accountFiscalCountryId: ref('res.country', 'base.et'),
      bankAccountCodePrefix: literal('211'),
      cashAccountCodePrefix: literal('211'),
      transferAccountCodePrefix: literal('212'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_et2215'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_et6435'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_et6436'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_et626001'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_et120001'),
      accountSaleTaxId: ref('account.tax', 'id_tax03'),
      accountPurchaseTaxId: ref('account.tax', 'id_tax08'),
      expenseAccountId: ref('account.account', 'l10n_et2301'),
      incomeAccountId: ref('account.account', 'l10n_et1100'),
      receivableAccountId: ref('account.account', 'l10n_et2211'),
      payableAccountId: ref('account.account', 'l10n_et3002'),
    },
  };
  assertEtTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertEtTemplateTargets(
  defaults: EtChartTemplateDefaults,
  accounts: readonly EtAccountBundleRow[],
  taxes: readonly EtTaxBundleRow[],
  taxGroups: readonly EtTaxGroupBundleRow[],
): void {
  // base.et has no bundle row of its own; the tax groups declare the ET
  // country (their country_id is base.et), so their codes are the evidence.
  const known: Readonly<Record<EtTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new EtDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
