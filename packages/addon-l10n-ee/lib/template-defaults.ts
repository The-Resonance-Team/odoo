import {
  EE_ACCOUNTS,
  EE_TAXES,
  EE_TAX_GROUPS,
  type EeAccountBundleRow,
  type EeTaxBundleRow,
  type EeTaxGroupBundleRow,
} from './bundle';
import { EeError } from './errors';

/**
 * Chart-template defaults of l10n_ee template_ee.py as pure data.
 *
 * Odoo applies these from AccountChartTemplate._get_ee_template_data,
 * _get_ee_res_company and _get_ee_account_account
 * (l10n_ee/models/template_ee.py:9-50). There is no loader here: this module
 * only exposes the mapping a caller applies to res.company and account.account
 * rows. Keys are the rewrite schema field names (packages/pkg-db/prisma);
 * the Odoo source name is the snake_case form of the same field, as noted on
 * each group.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type EeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type EeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: { readonly en_US?: string; readonly et_EE?: string } }
  | { readonly kind: 'ref'; readonly model: EeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type EeTemplateFieldValues = Readonly<Record<string, EeTemplateDefaultValue>>;

/**
 * The EE template defaults.
 *
 * Odoo keys _get_ee_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's concern.
 */
export interface EeChartTemplateDefaults {
  /** _get_ee_template_data code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_ee_res_company fields stored on CompanyAccount (res.company). */
  readonly company: EeTemplateFieldValues;
  /**
   * _get_ee_res_company fields stored on the CompanyL10nEe sidecar
   * (l10n_ee/models/res_company.py:7-8): the rewrite schema keeps addon
   * columns in sidecars (ADR 0006).
   */
  readonly companyL10nEe: EeTemplateFieldValues;
  /** _get_ee_account_account, keyed by account xmlid (AccountAccount fields). */
  readonly accounts: Readonly<Record<string, EeTemplateFieldValues>>;
}

const literal = (value: string | boolean): EeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: EeTemplateRefModel, xmlid: string): EeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_ee.py:12-49. The bundle arguments exist for the
 * fail-closed check: with the shipped EE bundle every target resolves, and a
 * bundle missing one throws a typed unknown_template_default_target instead
 * of returning a dangling default.
 */
export function eeChartTemplateDefaults(
  accounts: readonly EeAccountBundleRow[] = EE_ACCOUNTS,
  taxes: readonly EeTaxBundleRow[] = EE_TAXES,
  taxGroups: readonly EeTaxGroupBundleRow[] = EE_TAX_GROUPS,
): EeChartTemplateDefaults {
  const defaults: EeChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.ee'),
      bankAccountCodePrefix: literal('1001'),
      cashAccountCodePrefix: literal('1000'),
      transferAccountCodePrefix: literal('1008'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_ee_10201'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_ee_422'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_ee_673'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_ee_1009'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_ee_6850'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_ee_430'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_ee_420'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_ee_671'),
      accountSaleTaxId: ref('account.tax', 'l10n_ee_vat_out_24_g'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_ee_vat_in_24_g'),
      incomeAccountId: ref('account.account', 'l10n_ee_40000'),
      expenseAccountId: ref('account.account', 'l10n_ee_50'),
      receivableAccountId: ref('account.account', 'l10n_ee_10200'),
      payableAccountId: ref('account.account', 'l10n_ee_2010'),
      accountStockValuationId: ref('account.account', 'l10n_ee_1030'),
    },
    companyL10nEe: {
      l10nEeRoundingDifferenceLossAccountId: ref('account.account', 'l10n_ee_6851'),
      l10nEeRoundingDifferenceProfitAccountId: ref('account.account', 'l10n_ee_431'),
    },
    accounts: {
      l10n_ee_1030: {
        accountStockExpenseId: ref('account.account', 'l10n_ee_51'),
        accountStockVariationId: ref('account.account', 'l10n_ee_6810'),
      },
    },
  };
  assertEeTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertEeTemplateTargets(
  defaults: EeChartTemplateDefaults,
  accounts: readonly EeAccountBundleRow[],
  taxes: readonly EeTaxBundleRow[],
  taxGroups: readonly EeTaxGroupBundleRow[],
): void {
  // base.ee has no EE bundle row of its own; the tax groups declare the EE
  // country (their country_id is base.ee), so their codes are the evidence.
  const known: Readonly<Record<EeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: EeTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new EeError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  visit('companyL10nEe', defaults.companyL10nEe);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
