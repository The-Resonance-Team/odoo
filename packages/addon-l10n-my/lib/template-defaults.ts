import {
  MY_ACCOUNTS,
  MY_TAXES,
  MY_TAX_GROUPS,
  type MyAccountBundleRow,
  type MyTaxBundleRow,
  type MyTaxGroupBundleRow,
} from './bundle';
import { MyDataError } from './errors';

/**
 * Chart-template defaults of l10n_my template_my.py as pure data.
 *
 * The loader remains the only writer: this module exposes the mapping a caller
 * applies to res.company (Company/CompanyAccount sidecars), account.account and
 * account.journal rows. Keys are the Prisma field names of those rows; the Odoo
 * source name is the snake_case form of the same field.
 *
 * Odoo source: addons/l10n_my/models/template_my.py:9-80 (Odoo 20 @
 * 67611077d3ee).
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type MyTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MyTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'ref'; readonly model: MyTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MyTemplateFieldValues = Readonly<Record<string, MyTemplateDefaultValue>>;

/**
 * The MY template defaults. `company` applies to the loaded company;
 * `accounts` and `journals` are keyed by their template xmlid (Odoo's
 * account.journal keys are the generic `bank` journal, not a bundle row).
 */
export interface MyChartTemplateDefaults {
  /** `_get_my_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /**
   * `_get_my_res_company` (template_my.py:16-44). `deferredExpenseAccountId`
   * and `deferredRevenueAccountId` have no column in the pinned schema.
   */
  readonly company: MyTemplateFieldValues;
  /**
   * `_get_my_account_account` (template_my.py:63-80), keyed by account xmlid.
   * `assetDepreciationAccountId` and `assetExpenseAccountId` have no column in
   * the pinned schema (account_asset is not ported).
   */
  readonly accounts: Readonly<Record<string, MyTemplateFieldValues>>;
  /** `_get_my_account_journal` (template_my.py:46-51), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, MyTemplateFieldValues>>;
}

const literal = (value: string | boolean): MyTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: MyTemplateRefModel, xmlid: string): MyTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_my.py. The bundle arguments exist for the
 * fail-closed check: with the shipped MY bundle every target resolves, and a
 * bundle missing one throws `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function myChartTemplateDefaults(
  accounts: readonly MyAccountBundleRow[] = MY_ACCOUNTS,
  taxes: readonly MyTaxBundleRow[] = MY_TAXES,
  taxGroups: readonly MyTaxGroupBundleRow[] = MY_TAX_GROUPS,
): MyChartTemplateDefaults {
  const defaults: MyChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: ref('res.country', 'base.my'),
      bankAccountCodePrefix: literal('21010'),
      cashAccountCodePrefix: literal('21020'),
      transferAccountCodePrefix: literal('21070'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_my_220300'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_my_520400'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_my_680200'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_my_210400'),
      transferAccountId: ref('account.account', 'l10n_my_210700'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_my_680700'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_my_520600'),
      incomeAccountId: ref('account.account', 'l10n_my_510000'),
      expenseAccountId: ref('account.account', 'l10n_my_610200'),
      accountStockValuationId: ref('account.account', 'l10n_my_260400'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_my_999002'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_my_999001'),
      deferredExpenseAccountId: ref('account.account', 'l10n_my_230600'),
      deferredRevenueAccountId: ref('account.account', 'l10n_my_410400'),
      receivableAccountId: ref('account.account', 'l10n_my_220100'),
      payableAccountId: ref('account.account', 'l10n_my_440100'),
      accountSaleTaxId: ref('account.tax', 'l10n_my_tax_sale_10'),
      taxCalculationRoundingMethod: literal('round_per_line'),
    },
    accounts: {
      l10n_my_260400: { accountStockVariationId: ref('account.account', 'l10n_my_611100') },
      l10n_my_110100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110110'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700100'),
      },
      l10n_my_110200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110210'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700200'),
      },
      l10n_my_110300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110310'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700300'),
      },
      l10n_my_110400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110410'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700400'),
      },
      l10n_my_110500: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110510'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700500'),
      },
      l10n_my_110600: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110610'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700600'),
      },
      l10n_my_110700: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110710'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700700'),
      },
      l10n_my_110800: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_110810'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700800'),
      },
      l10n_my_115100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_115110'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_700900'),
      },
      l10n_my_118100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_118120'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_701000'),
      },
      l10n_my_120100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_120110'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_701100'),
      },
      l10n_my_120200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_120210'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_701200'),
      },
      l10n_my_120300: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_120310'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_701300'),
      },
      l10n_my_120400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_my_120410'),
        assetExpenseAccountId: ref('account.account', 'l10n_my_701400'),
      },
    },
    journals: {
      bank: { defaultAccountId: ref('account.account', 'l10n_my_210100') },
    },
  };
  assertMyTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/** The MY template code used by chart-template dispatch. */
export const MY_TEMPLATE_CODE = 'my';

/**
 * What `_get_account_parent_xmlid` decides (template_my.py:53-60):
 * `{ kind: 'parent', xmlid }` for the three MY journal prefixes, `none` for
 * another prefix of the MY template (Odoo returns None, so no parent is set),
 * and `super` for another template (Odoo calls the base method).
 */
export type MyAccountParentDefault =
  | { readonly kind: 'parent'; readonly xmlid: string }
  | { readonly kind: 'none' }
  | { readonly kind: 'super' };

const MY_ACCOUNT_PARENTS: Readonly<Record<string, string>> = {
  '21010': 'l10n_my_210000',
  '21020': 'l10n_my_210000',
  '21070': 'l10n_my_210000',
};

/**
 * `_get_account_parent_xmlid(code_prefix, template_code)`
 * (template_my.py:53-60), used by `_get_account_parent_id`
 * (addons/account/models/chart_template.py:889-896).
 */
export function myAccountParentXmlid(
  codePrefix: string,
  templateCode: string,
): MyAccountParentDefault {
  if (templateCode !== MY_TEMPLATE_CODE) return { kind: 'super' };
  const xmlid = MY_ACCOUNT_PARENTS[codePrefix];
  return xmlid === undefined ? { kind: 'none' } : { kind: 'parent', xmlid };
}

function assertMyTemplateTargets(
  defaults: MyChartTemplateDefaults,
  accounts: readonly MyAccountBundleRow[],
  taxes: readonly MyTaxBundleRow[],
  taxGroups: readonly MyTaxGroupBundleRow[],
): void {
  // base.my has no bundle row of its own; the tax groups declare the MY
  // country (their country_id is base.my), so their codes are the evidence.
  const known: Readonly<Record<MyTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: MyTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new MyDataError(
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
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit(`journal.${xmlid}`, fields);
  }
}
