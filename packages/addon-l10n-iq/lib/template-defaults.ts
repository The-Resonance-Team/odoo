import {
  IQ_ACCOUNTS,
  IQ_TAX_GROUPS,
  type IqAccountBundleRow,
  type IqTaxGroupBundleRow,
} from './bundle';
import { IqLocalizationError } from './errors';

/**
 * Chart-template defaults of l10n_iq models/template_iq.py as pure data.
 *
 * This module is the mapping a caller would apply to res.company
 * (CompanyAccount, and the mrp_account sidecar for the production-cost account).
 * Keys are the Prisma field names of those rows; the Odoo source name is the
 * snake_case form of the same field. Odoo keys _get_iq_res_company by
 * self.env.company.id; the mapping targets the company being loaded, so the id
 * is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type IqTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type IqTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: IqTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type IqTemplateFieldValues = Readonly<Record<string, IqTemplateDefaultValue>>;

export interface IqChartTemplateDefaults {
  /** _get_iq_template_data code_digits: account codes are padded to 6. */
  readonly codeDigits: string;
  /**
   * _get_iq_res_company. \`deferredExpenseAccountId\` and
   * \`deferredRevenueAccountId\` have no column in the pinned account schema;
   * \`stockAccountProductionCostId\` lives on the mrp_account company sidecar
   * (CompanyMrpAccount), not on CompanyAccount.
   */
  readonly company: IqTemplateFieldValues;
}

const literal = (value: string | boolean): IqTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: IqTemplateRefModel, xmlid: string): IqTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_iq.py: code_digits plus the 20 res.company
 * values. The bundle arguments exist for the fail-closed check: with the
 * shipped IQ bundle every target resolves, and a bundle missing one throws a
 * typed \`unknown_template_default_target\` instead of returning a dangling
 * default.
 */
export function iqChartTemplateDefaults(
  accounts: readonly IqAccountBundleRow[] = IQ_ACCOUNTS,
  taxGroups: readonly IqTaxGroupBundleRow[] = IQ_TAX_GROUPS,
): IqChartTemplateDefaults {
  const defaults: IqChartTemplateDefaults = {
    // _get_iq_template_data, template_iq.py:9-13
    codeDigits: '6',
    company: {
      // _get_iq_res_company, template_iq.py:15-40
      accountFiscalCountryId: ref('res.country', 'base.iq'),
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'iq_account_100202'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'iq_account_400301'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'iq_account_500903'),
      accountJournalSuspenseAccountId: ref('account.account', 'iq_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'iq_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'iq_account_400304'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'iq_account_400302'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'iq_account_500909'),
      deferredExpenseAccountId: ref('account.account', 'iq_account_100416'),
      deferredRevenueAccountId: ref('account.account', 'iq_account_200401'),
      expenseAccountId: ref('account.account', 'iq_account_500101'),
      incomeAccountId: ref('account.account', 'iq_account_400101'),
      receivableAccountId: ref('account.account', 'iq_account_100201'),
      payableAccountId: ref('account.account', 'iq_account_200101'),
      accountStockValuationId: ref('account.account', 'iq_account_100502'),
      stockAccountProductionCostId: ref('account.account', 'iq_account_100505'),
    },
  };
  assertIqTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertIqTemplateTargets(
  defaults: IqChartTemplateDefaults,
  accounts: readonly IqAccountBundleRow[],
  taxGroups: readonly IqTaxGroupBundleRow[],
): void {
  // base.iq has no IQ bundle row of its own; the tax groups declare the IQ
  // country (their country_id is base.iq), so their codes are the evidence.
  const known: Readonly<Record<IqTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => 'base.' + row.countryCode.toLowerCase())),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new IqLocalizationError(
        'unknown_template_default_target',
        'unknown_template_default_target: company.' +
          field +
          ' -> ' +
          value.model +
          ' ' +
          value.xmlid,
      );
    }
  }
}
