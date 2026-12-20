import {
  NORWAY_ACCOUNTS,
  NORWAY_TAX_GROUPS,
  NORWAY_TAXES,
  type NorwayAccountBundleRow,
  type NorwayTaxBundleRow,
  type NorwayTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_no template_no.py as pure data.
 *
 * Source: odoo-old/addons/l10n_no/models/template_no.py:10-35. The loader
 * remains the only writer: this module exposes the mapping a caller applies
 * to res.company (the Company/CompanyAccount sidecars). Keys are the Prisma
 * field names of those rows; the Odoo source name is the snake_case form of
 * the same field. Odoo keys _get_no_res_company by self.env.company.id; the
 * mapping targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type NorwayTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type NorwayTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: NorwayTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type NorwayTemplateFieldValues = Readonly<Record<string, NorwayTemplateDefaultValue>>;

/** Thrown when a default references a target the bundled l10n_no data lacks. */
export class NorwayTemplateError extends Error {
  readonly code = 'unknown_template_default_target';

  constructor(message: string) {
    super(message);
    this.name = 'NorwayTemplateError';
  }
}

/** The l10n_no template defaults: code padding plus the loaded company's fields. */
export interface NorwayChartTemplateDefaults {
  /** `_get_no_template_data` code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** `_get_no_res_company` field values for the loaded company. */
  readonly company: NorwayTemplateFieldValues;
}

const literal = (value: string | boolean): NorwayTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: NorwayTemplateRefModel, xmlid: string): NorwayTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_no.py (26 lines) with its xmlid target. The
 * bundle arguments exist for the fail-closed check: with the shipped NO
 * bundle every target resolves, and a bundle missing one throws a typed
 * unknown_template_default_target instead of returning a dangling default.
 */
export function norwayChartTemplateDefaults(
  accounts: readonly NorwayAccountBundleRow[] = NORWAY_ACCOUNTS,
  taxes: readonly NorwayTaxBundleRow[] = NORWAY_TAXES,
  taxGroups: readonly NorwayTaxGroupBundleRow[] = NORWAY_TAX_GROUPS,
): NorwayChartTemplateDefaults {
  const defaults: NorwayChartTemplateDefaults = {
    codeDigits: '4',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.no'),
      bankAccountCodePrefix: literal('1920'),
      cashAccountCodePrefix: literal('1900'),
      transferAccountCodePrefix: literal('1940'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'chart1500'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'chart8060'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'chart8160'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'chart4372'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'chart3082'),
      accountSaleTaxId: ref('account.tax', 'tax3'),
      accountPurchaseTaxId: ref('account.tax', 'tax2'),
      expenseAccountId: ref('account.account', 'chart4000'),
      incomeAccountId: ref('account.account', 'chart3000'),
      receivableAccountId: ref('account.account', 'chart1500'),
      payableAccountId: ref('account.account', 'chart2400'),
    },
  };
  assertNorwayTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertNorwayTemplateTargets(
  defaults: NorwayChartTemplateDefaults,
  accounts: readonly NorwayAccountBundleRow[],
  taxes: readonly NorwayTaxBundleRow[],
  taxGroups: readonly NorwayTaxGroupBundleRow[],
): void {
  // base.no has no NO bundle row of its own; the tax groups declare the NO
  // country (their country_id is base.no), so their codes are the evidence.
  const known: Readonly<Record<NorwayTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new NorwayTemplateError(
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
