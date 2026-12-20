import {
  CO_ACCOUNTS,
  CO_TAX_GROUPS,
  CO_TAXES,
  type CoAccountBundleRow,
  type CoTaxBundleRow,
  type CoTaxGroupBundleRow,
} from './bundle';
import { CoLoadError } from './errors';
import type { CoTranslatedText } from './types';

/**
 * Chart-template defaults of l10n_co template_co.py as pure data.
 *
 * Only the mapping is exposed: this module never writes. A caller applies it
 * to res.company (the CompanyAccount/CompanyStockAccount/sale sidecars),
 * account.account rows and res.country. Keys are the Prisma field names of
 * those rows; the Odoo source name is the snake_case form of the same field.
 *
 * Odoo keys _get_co_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type CoTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CoTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: CoTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type CoTemplateFieldValues = Readonly<Record<string, CoTemplateDefaultValue>>;

/**
 * The CO template defaults.
 *
 * `company` applies to the loaded company and `accounts` is keyed by the
 * account template xmlid (`co_puc_*`). template_co.py defines no journal
 * defaults.
 */
export interface CoChartTemplateDefaults {
  /** `_get_co_template_data` code_digits: account codes are already full PUC codes. */
  readonly codeDigits: string;
  /**
   * `_get_co_res_company`. `deferredExpenseAccountId` and
   * `deferredRevenueAccountId` have no column anywhere in the pinned schema;
   * `downpaymentAccountId` lives on the sale sidecar,
   * `withholdingTaxBaseAccountId` on the withholding-tax sidecar and
   * `accountProductionWipAccountId`/`accountProductionWipOverheadAccountId`
   * on the stock company sidecar, not on CompanyAccount.
   */
  readonly company: CoTemplateFieldValues;
  /** `_get_co_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CoTemplateFieldValues>>;
}

const literal = (value: string | boolean): CoTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: CoTemplateRefModel, xmlid: string): CoTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_co.py (62 lines) with its xmlid target. The bundle
 * arguments exist for the fail-closed check: with the shipped CO bundle every
 * target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function coChartTemplateDefaults(
  accounts: readonly CoAccountBundleRow[] = CO_ACCOUNTS,
  taxes: readonly CoTaxBundleRow[] = CO_TAXES,
  taxGroups: readonly CoTaxGroupBundleRow[] = CO_TAX_GROUPS,
): CoChartTemplateDefaults {
  const defaults: CoChartTemplateDefaults = {
    codeDigits: '0',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.co'),
      bankAccountCodePrefix: literal('1110'),
      cashAccountCodePrefix: literal('1105'),
      transferAccountCodePrefix: literal('1115'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'co_puc_130507'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'co_puc_421005'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'co_puc_530505'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'co_puc_530535'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'co_puc_421040'),
      accountSaleTaxId: ref('account.tax', 'l10n_co_tax_8'),
      accountPurchaseTaxId: ref('account.tax', 'l10n_co_tax_1'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'co_puc_428000'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'co_puc_532000'),
      deferredExpenseAccountId: ref('account.account', 'co_puc_170500'),
      deferredRevenueAccountId: ref('account.account', 'co_puc_270505'),
      expenseAccountId: ref('account.account', 'co_puc_610000'),
      incomeAccountId: ref('account.account', 'co_puc_413500'),
      receivableAccountId: ref('account.account', 'co_puc_130500'),
      payableAccountId: ref('account.account', 'co_puc_220500'),
      downpaymentAccountId: ref('account.account', 'co_puc_280500'),
      withholdingTaxBaseAccountId: ref('account.account', 'co_puc_236500'),
      accountStockValuationId: ref('account.account', 'co_puc_140500'),
      accountProductionWipAccountId: ref('account.account', 'co_puc_141000'),
      accountProductionWipOverheadAccountId: ref('account.account', 'co_puc_730000'),
    },
    accounts: {
      co_puc_140500: {
        accountStockExpenseId: ref('account.account', 'co_puc_621000'),
        accountStockVariationId: ref('account.account', 'co_puc_146501'),
      },
      co_puc_150405: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_150405'),
        assetExpenseAccountId: ref('account.account', 'co_puc_514510'),
      },
      co_puc_150410: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_150410'),
        assetExpenseAccountId: ref('account.account', 'co_puc_514510'),
      },
      co_puc_150800: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_150800'),
        assetExpenseAccountId: ref('account.account', 'co_puc_514510'),
      },
      co_puc_151200: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_151200'),
        assetExpenseAccountId: ref('account.account', 'co_puc_513510'),
      },
      co_puc_152000: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_152000'),
        assetExpenseAccountId: ref('account.account', 'co_puc_519530'),
      },
      co_puc_152400: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_152400'),
        assetExpenseAccountId: ref('account.account', 'co_puc_519530'),
      },
      co_puc_152800: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_152800'),
        assetExpenseAccountId: ref('account.account', 'co_puc_519530'),
      },
      co_puc_154000: {
        assetDepreciationAccountId: ref('account.account', 'co_puc_154000'),
        assetExpenseAccountId: ref('account.account', 'co_puc_524540'),
      },
    },
  };
  assertCoTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertCoTemplateTargets(
  defaults: CoChartTemplateDefaults,
  accounts: readonly CoAccountBundleRow[],
  taxes: readonly CoTaxBundleRow[],
  taxGroups: readonly CoTaxGroupBundleRow[],
): void {
  // The CO tax groups declare the CO country (their country_id is base.co).
  const known: Readonly<Record<CoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: CoTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new CoLoadError(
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
