import {
  HU_ACCOUNTS,
  HU_TAX_GROUPS,
  HU_TAXES,
  type HuAccountBundleRow,
  type HuTaxBundleRow,
  type HuTaxGroupBundleRow,
  type HuTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_hu template_hu.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company and account.account rows. Keys are the Prisma
 * field names of those rows; the Odoo source name is the snake_case form of the
 * same field.
 *
 * Odoo keys _get_hu_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 *
 * Source: l10n_hu/models/template_hu.py:9-13 (code_digits),
 * :15-33 (res.company), :35-42 (account.account). The file defines no
 * account.journal template.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type HuTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type HuTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: HuTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: HuTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type HuTemplateFieldValues = Readonly<Record<string, HuTemplateDefaultValue>>;

/** The HU template defaults: the loaded company and per-account rows. */
export interface HuChartTemplateDefaults {
  /** `_get_hu_template_data` `code_digits`: account codes are 6 digits. */
  readonly codeDigits: string;
  /** `_get_hu_res_company`: 13 fields of the loaded company. */
  readonly company: HuTemplateFieldValues;
  /** `_get_hu_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, HuTemplateFieldValues>>;
}

const literal = (value: string | boolean): HuTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: HuTemplateRefModel, xmlid: string): HuTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_hu.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped HU bundle every target
 * resolves, and a bundle missing one throws instead of returning a dangling
 * default.
 */
export function huChartTemplateDefaults(
  accounts: readonly HuAccountBundleRow[] = HU_ACCOUNTS,
  taxes: readonly HuTaxBundleRow[] = HU_TAXES,
  taxGroups: readonly HuTaxGroupBundleRow[] = HU_TAX_GROUPS,
): HuChartTemplateDefaults {
  const defaults: HuChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.hu'),
      bankAccountCodePrefix: literal('384'),
      cashAccountCodePrefix: literal('381'),
      transferAccountCodePrefix: literal('389'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_hu_976'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_hu_876'),
      accountSaleTaxId: ref('account.tax', 'F27'),
      accountPurchaseTaxId: ref('account.tax', 'V27'),
      expenseAccountId: ref('account.account', 'l10n_hu_811'),
      incomeAccountId: ref('account.account', 'l10n_hu_911'),
      receivableAccountId: ref('account.account', 'l10n_hu_311'),
      payableAccountId: ref('account.account', 'l10n_hu_454'),
      accountStockValuationId: ref('account.account', 'l10n_hu_211'),
    },
    accounts: {
      l10n_hu_211: {
        accountStockExpenseId: ref('account.account', 'l10n_hu_5111'),
        accountStockVariationId: ref('account.account', 'l10n_hu_581'),
      },
    },
  };
  assertHuTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertHuTemplateTargets(
  defaults: HuChartTemplateDefaults,
  accounts: readonly HuAccountBundleRow[],
  taxes: readonly HuTaxBundleRow[],
  taxGroups: readonly HuTaxGroupBundleRow[],
): void {
  // base.hu has no HU bundle row of its own; the tax groups declare the HU
  // country (their country_id is base.hu), so their codes are the evidence.
  const known: Readonly<Record<HuTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: HuTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
