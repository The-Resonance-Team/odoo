import {
  TN_ACCOUNTS,
  TN_TAX_GROUPS,
  TN_TAXES,
  type TnAccountBundleRow,
  type TnTaxBundleRow,
  type TnTaxGroupBundleRow,
  type TnTranslatedText,
} from './bundle';
import { TnDataError } from './errors';

/**
 * Chart-template defaults of l10n_tn template_tn.py as pure data.
 *
 * The mapping is what a caller applies to res.company (the CompanyAccount
 * sidecar), account.account rows and account.journal rows. Keys are the
 * Prisma field names of those rows; the Odoo source name is the snake_case
 * form of the same field except where a doc comment says otherwise.
 *
 * Odoo keys _get_tn_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type TnTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type TnTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: TnTranslatedText }
  | { readonly kind: 'ref'; readonly model: TnTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type TnTemplateFieldValues = Readonly<Record<string, TnTemplateDefaultValue>>;

/** The TN template defaults: the loaded company and its account overrides. */
export interface TnChartTemplateDefaults {
  /** `_get_tn_template_data` `code_digits` (template_tn.py:10-14). */
  readonly codeDigits: string;
  /**
   * `_get_tn_res_company` (template_tn.py:16-39): bank/cash/transfer prefixes,
   * fiscal country, default sale/purchase taxes and the account many2ones.
   */
  readonly company: TnTemplateFieldValues;
  /** `_get_tn_account_account` (template_tn.py:41-47), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, TnTemplateFieldValues>>;
}

const literal = (value: string | boolean): TnTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: TnTemplateRefModel, xmlid: string): TnTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_tn.py (47 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped TN bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function tnChartTemplateDefaults(
  accounts: readonly TnAccountBundleRow[] = TN_ACCOUNTS,
  taxes: readonly TnTaxBundleRow[] = TN_TAXES,
  taxGroups: readonly TnTaxGroupBundleRow[] = TN_TAX_GROUPS,
): TnChartTemplateDefaults {
  const defaults: TnChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.tn'),
      bankAccountCodePrefix: literal('5321'),
      cashAccountCodePrefix: literal('5411'),
      transferAccountCodePrefix: literal('58'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_tn_5411'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_tn_756'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_tn_655'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_tn_609'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_tn_709'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_tn_756'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_tn_655'),
      accountSaleTaxId: ref('account.tax', 'l10n_tn_tax_vat_sale_19'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_tn_tax_vat_purchase_19_other_local'),
      expenseAccountId: ref('account.account', 'l10n_tn_607'),
      incomeAccountId: ref('account.account', 'l10n_tn_707'),
      receivableAccountId: ref('account.account', 'l10n_tn_4111'),
      payableAccountId: ref('account.account', 'l10n_tn_4011'),
      accountStockValuationId: ref('account.account', 'l10n_tn_311'),
    },
    accounts: {
      l10n_tn_311: {
        accountStockExpenseId: ref('account.account', 'l10n_tn_601'),
        accountStockVariationId: ref('account.account', 'l10n_tn_6031'),
      },
    },
  };
  assertTnTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertTnTemplateTargets(
  defaults: TnChartTemplateDefaults,
  accounts: readonly TnAccountBundleRow[],
  taxes: readonly TnTaxBundleRow[],
  taxGroups: readonly TnTaxGroupBundleRow[],
): void {
  // base.tn has no TN bundle row of its own; the tax groups declare the TN
  // country (their country_id is base.tn), so their codes are the evidence.
  const known: Readonly<Record<TnTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: TnTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new TnDataError(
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
