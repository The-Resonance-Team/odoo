import {
  CO_ACCOUNTS,
  CO_TAXES,
  CO_TAX_GROUPS,
  type CoAccountBundleRow,
  type CoTaxBundleRow,
  type CoTaxGroupBundleRow,
} from './bundle';
import { CoTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_co template_co.py as pure data.
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company and account.account rows. Keys are the
 * camelCase form of the Odoo field names (the Prisma field names of the same
 * rows where a column exists); the doc comment says where a target lives in
 * the pinned schema when it is not on CompanyAccount.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type CoTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CoTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | {
      readonly kind: 'ref';
      readonly model: CoTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type CoTemplateFieldValues = Readonly<Record<string, CoTemplateDefaultValue>>;

/**
 * The CO template defaults. `company` applies to the loaded company and
 * `accounts` is keyed by account.account template xmlid.
 */
export interface CoChartTemplateDefaults {
  /** `_get_co_template_data` `code_digits`: codes are not padded. */
  readonly codeDigits: string;
  /**
   * `_get_co_res_company`. deferredExpenseAccountId and
   * deferredRevenueAccountId have no column anywhere in the pinned schema;
   * downpaymentAccountId lives on the sale company sidecar (CompanySale),
   * withholdingTaxBaseAccountId on the withholding sidecar and
   * accountProductionWipAccountId on the stock company sidecar
   * (CompanyStockAccount); accountProductionWipOverheadAccountId has no
   * column.
   */
  readonly company: CoTemplateFieldValues;
  /**
   * `_get_co_account_account`, keyed by account xmlid.
   * assetDepreciationAccountId / assetExpenseAccountId have no column in the
   * pinned schema (account_asset is not ported); the stock pair exists on
   * AccountAccount.
   */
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

const account = (xmlid: string): CoTemplateDefaultValue => ref('account.account', xmlid);
const tax = (xmlid: string): CoTemplateDefaultValue => ref('account.tax', xmlid);
const country = (xmlid: string): CoTemplateDefaultValue => ref('res.country', xmlid);

/**
 * Every default of template_co.py (62 lines) with its xmlid target.
 *
 * `_get_co_template_data` (template_co.py:9-13) has only code_digits;
 * `_get_co_res_company` (:15-45) is `company`; `_get_co_account_account`
 * (:47-62) is `accounts`. The bundle arguments exist for the fail-closed
 * check: with the shipped CO bundle every target resolves, and a bundle
 * missing one throws a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function coChartTemplateDefaults(
  accounts: readonly CoAccountBundleRow[] = CO_ACCOUNTS,
  taxes: readonly CoTaxBundleRow[] = CO_TAXES,
  taxGroups: readonly CoTaxGroupBundleRow[] = CO_TAX_GROUPS,
): CoChartTemplateDefaults {
  const defaults: CoChartTemplateDefaults = {
    codeDigits: '0',
    company: {
      // template_co.py:19-43, in source order.
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: country('base.co'),
      bankAccountCodePrefix: literal('1110'),
      cashAccountCodePrefix: literal('1105'),
      transferAccountCodePrefix: literal('1115'),
      accountDefaultPosReceivableAccountId: account('co_puc_130507'),
      incomeCurrencyExchangeAccountId: account('co_puc_421005'),
      expenseCurrencyExchangeAccountId: account('co_puc_530505'),
      accountJournalEarlyPayDiscountLossAccountId: account('co_puc_530535'),
      accountJournalEarlyPayDiscountGainAccountId: account('co_puc_421040'),
      accountSaleTaxId: tax('l10n_co_tax_8'),
      accountPurchaseTaxId: tax('l10n_co_tax_1'),
      defaultCashDifferenceIncomeAccountId: account('co_puc_428000'),
      defaultCashDifferenceExpenseAccountId: account('co_puc_532000'),
      deferredExpenseAccountId: account('co_puc_170500'),
      deferredRevenueAccountId: account('co_puc_270505'),
      expenseAccountId: account('co_puc_610000'),
      incomeAccountId: account('co_puc_413500'),
      receivableAccountId: account('co_puc_130500'),
      payableAccountId: account('co_puc_220500'),
      downpaymentAccountId: account('co_puc_280500'),
      withholdingTaxBaseAccountId: account('co_puc_236500'),
      accountStockValuationId: account('co_puc_140500'),
      accountProductionWipAccountId: account('co_puc_141000'),
      accountProductionWipOverheadAccountId: account('co_puc_730000'),
    },
    accounts: {
      // template_co.py:50-61.
      co_puc_140500: {
        accountStockExpenseId: account('co_puc_621000'),
        accountStockVariationId: account('co_puc_146501'),
      },
      co_puc_150405: {
        assetDepreciationAccountId: account('co_puc_150405'),
        assetExpenseAccountId: account('co_puc_514510'),
      },
      co_puc_150410: {
        assetDepreciationAccountId: account('co_puc_150410'),
        assetExpenseAccountId: account('co_puc_514510'),
      },
      co_puc_150800: {
        assetDepreciationAccountId: account('co_puc_150800'),
        assetExpenseAccountId: account('co_puc_514510'),
      },
      co_puc_151200: {
        assetDepreciationAccountId: account('co_puc_151200'),
        assetExpenseAccountId: account('co_puc_513510'),
      },
      co_puc_152000: {
        assetDepreciationAccountId: account('co_puc_152000'),
        assetExpenseAccountId: account('co_puc_519530'),
      },
      co_puc_152400: {
        assetDepreciationAccountId: account('co_puc_152400'),
        assetExpenseAccountId: account('co_puc_519530'),
      },
      co_puc_152800: {
        assetDepreciationAccountId: account('co_puc_152800'),
        assetExpenseAccountId: account('co_puc_519530'),
      },
      co_puc_154000: {
        assetDepreciationAccountId: account('co_puc_154000'),
        assetExpenseAccountId: account('co_puc_524540'),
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
  // base.co has no CO bundle row of its own; the tax groups declare the CO
  // country (their country_id is base.co), so their codes are the evidence.
  const known: Readonly<Record<CoTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: CoTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new CoTemplateError(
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
