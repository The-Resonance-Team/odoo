import {
  IE_ACCOUNTS,
  IE_TAXES,
  IE_TAX_GROUPS,
  type IeAccountBundleRow,
  type IeTaxBundleRow,
  type IeTaxGroupBundleRow,
  type IeTranslatedText,
} from './bundle';
import { IeDataError } from './errors';

/**
 * Chart-template defaults of l10n_ie template_ie.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company and account.account rows. Keys are the Prisma
 * field names of those rows; the Odoo source name is the snake_case form of
 * the same field.
 *
 * Odoo keys _get_ie_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 *
 * Source: l10n_ie/models/template_ie.py:9-13 (code_digits),
 * :15-38 (res.company), :40-46 (account.account). The file defines no
 * account.journal template.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type IeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type IeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: IeTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: IeTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type IeTemplateFieldValues = Readonly<Record<string, IeTemplateDefaultValue>>;

/** The IE template defaults: the loaded company and per-account rows. */
export interface IeChartTemplateDefaults {
  /** `_get_ie_template_data` `code_digits`: account codes are 6 digits. */
  readonly codeDigits: string;
  /** `_get_ie_res_company`: 18 fields of the loaded company. */
  readonly company: IeTemplateFieldValues;
  /** `_get_ie_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, IeTemplateFieldValues>>;
}

const literal = (value: string | boolean): IeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: IeTemplateRefModel, xmlid: string): IeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ie.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped IE bundle every target
 * resolves, and a bundle missing one throws instead of returning a dangling
 * default.
 */
export function ieChartTemplateDefaults(
  accounts: readonly IeAccountBundleRow[] = IE_ACCOUNTS,
  taxes: readonly IeTaxBundleRow[] = IE_TAXES,
  taxGroups: readonly IeTaxGroupBundleRow[] = IE_TAX_GROUPS,
): IeChartTemplateDefaults {
  const defaults: IeChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.ie'),
      bankAccountCodePrefix: literal('230'),
      cashAccountCodePrefix: literal('231'),
      transferAccountCodePrefix: literal('232'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_ie_account_2101'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_ie_account_761'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_ie_account_661'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_ie_account_640'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_ie_account_730'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_ie_account_641'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_ie_account_731'),
      accountSaleTaxId: ref('account.tax', 'ie_tax_sale_goods_23'),
      accountPurchaseTaxId: ref('account.tax', 'ie_tax_purchase_goods_23'),
      expenseAccountId: ref('account.account', 'l10n_ie_account_60'),
      incomeAccountId: ref('account.account', 'l10n_ie_account_70'),
      receivableAccountId: ref('account.account', 'l10n_ie_account_2100'),
      payableAccountId: ref('account.account', 'l10n_ie_account_34'),
      accountStockValuationId: ref('account.account', 'l10n_ie_account_2000'),
    },
    accounts: {
      l10n_ie_account_2000: {
        accountStockVariationId: ref('account.account', 'l10n_ie_account_60'),
      },
    },
  };
  assertIeTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertIeTemplateTargets(
  defaults: IeChartTemplateDefaults,
  accounts: readonly IeAccountBundleRow[],
  taxes: readonly IeTaxBundleRow[],
  taxGroups: readonly IeTaxGroupBundleRow[],
): void {
  // base.ie has no IE bundle row of its own; the tax groups declare the IE
  // country (their country_id is base.ie), so their codes are the evidence.
  const known: Readonly<Record<IeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`)),
  };
  const visit = (where: string, fields: IeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new IeDataError(
          'unknown_template_default_target',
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
