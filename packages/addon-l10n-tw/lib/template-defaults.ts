import {
  TW_ACCOUNTS,
  TW_TAXES,
  TW_TAX_GROUPS,
  type TwAccountBundleRow,
  type TwTaxBundleRow,
  type TwTaxGroupBundleRow,
  type TwTranslatedText,
} from './bundle';
import { TwDataError } from './errors';

/**
 * Chart-template defaults of l10n_tw models/template_tw.py as pure data.
 *
 * This module only exposes the mapping a caller applies to res.company (the
 * Company/CompanyAccount/CompanyStockAccount/CompanyMrpAccount sidecars),
 * account.account and account.journal rows. Keys are the Prisma field names of
 * those rows; the Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_tw_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type TwTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type TwTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: TwTranslatedText }
  | { readonly kind: 'ref'; readonly model: TwTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type TwTemplateFieldValues = Readonly<Record<string, TwTemplateDefaultValue>>;

/**
 * The TW template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their account-module template xmlid
 * (Odoo's account.journal keys are the generic `bank` and `cash` journals).
 */
export interface TwChartTemplateDefaults {
  /** `_get_tw_template_data` `code_digits`: account codes are padded to 4. */
  readonly codeDigits: string;
  /** `_get_tw_res_company`, template_tw.py:15-47. */
  readonly company: TwTemplateFieldValues;
  /** `_get_tw_account_account`, template_tw.py:62-68, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, TwTemplateFieldValues>>;
  /** `_get_tw_account_journal`, template_tw.py:49-60. */
  readonly journals: Readonly<Record<string, TwTemplateFieldValues>>;
}

const literal = (value: string | boolean): TwTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: TwTranslatedText): TwTemplateDefaultValue => ({ kind: 'text', value });
const ref = (model: TwTemplateRefModel, xmlid: string): TwTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_tw.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped TW bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 *
 * Target rows: company fields live on CompanyAccount except
 * accountProductionWipAccountId/accountProductionWipOverheadAccountId
 * (CompanyStockAccount) and stockAccountProductionCostId (CompanyMrpAccount);
 * deferredExpenseAccountId and deferredRevenueAccountId have no column in the
 * pinned schema but are kept as the source declares them.
 */
export function twChartTemplateDefaults(
  accounts: readonly TwAccountBundleRow[] = TW_ACCOUNTS,
  taxes: readonly TwTaxBundleRow[] = TW_TAXES,
  taxGroups: readonly TwTaxGroupBundleRow[] = TW_TAX_GROUPS,
): TwChartTemplateDefaults {
  const defaults: TwChartTemplateDefaults = {
    // _get_tw_template_data, template_tw.py:9-13
    codeDigits: '4',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.tw'),
      bankAccountCodePrefix: literal('1100'),
      cashAccountCodePrefix: literal('1101'),
      transferAccountCodePrefix: literal('1103'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_tw_account_1102'),
      transferAccountId: ref('account.account', 'l10n_tw_account_1103'),
      deferredExpenseAccountId: ref('account.account', 'l10n_tw_account_1411'),
      deferredRevenueAccountId: ref('account.account', 'l10n_tw_account_2141'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_tw_account_1157'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_tw_account_7171'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_tw_account_7541'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_tw_account_4821'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_tw_account_7191'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_tw_account_7181'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_tw_account_7561'),
      accountSaleTaxId: ref('account.tax', 'l10n_tw_tax_sale_5_tr_vat'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_tw_tax_purchase_5_vat_pc_uid'),
      expenseAccountId: ref('account.account', 'l10n_tw_account_5601'),
      incomeAccountId: ref('account.account', 'l10n_tw_account_4111'),
      receivableAccountId: ref('account.account', 'l10n_tw_account_1156'),
      payableAccountId: ref('account.account', 'l10n_tw_account_2171'),
      accountProductionWipAccountId: ref('account.account', 'l10n_tw_account_1314'),
      accountProductionWipOverheadAccountId: ref('account.account', 'l10n_tw_account_5601'),
      taxCalculationRoundingMethod: literal('round_globally'),
      accountStockValuationId: ref('account.account', 'l10n_tw_account_1315'),
      stockAccountProductionCostId: ref('account.account', 'l10n_tw_account_5101'),
    },
    accounts: {
      l10n_tw_account_1315: {
        accountStockVariationId: ref('account.account', 'l10n_tw_account_5101'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_tw_account_1100') },
      cash: {
        // i18n/zh_TW.po translates "Cash" as "現金".
        name: text({ en_US: 'Cash', zh_TW: '現金' }),
        type: literal('cash'),
        defaultAccountId: ref('account.account', 'l10n_tw_account_1101'),
      },
    },
  };
  assertTwTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertTwTemplateTargets(
  defaults: TwChartTemplateDefaults,
  accounts: readonly TwAccountBundleRow[],
  taxes: readonly TwTaxBundleRow[],
  taxGroups: readonly TwTaxGroupBundleRow[],
): void {
  const known: Readonly<Record<TwTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const visit = (where: string, fields: TwTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new TwDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts))
    visit(`account.${xmlid}`, fields);
  for (const [xmlid, fields] of Object.entries(defaults.journals))
    visit(`journal.${xmlid}`, fields);
}
