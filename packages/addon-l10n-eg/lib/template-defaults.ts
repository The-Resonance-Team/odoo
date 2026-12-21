import {
  EG_ACCOUNTS,
  EG_TAX_GROUPS,
  EG_TAXES,
  type EgAccountBundleRow,
  type EgTaxBundleRow,
  type EgTaxGroupBundleRow,
  type EgTranslatedText,
} from './bundle';
import { EgLocalizationError } from './errors';

/**
 * Chart-template defaults of l10n_eg template_eg.py as pure data
 * (models/template_eg.py:9-82).
 *
 * The loader remains the only writer: this module only exposes the mapping a
 * caller applies to res.company, account.account and account.journal rows.
 * Keys are the Odoo field names; a reference value carries the model and
 * xmlid Odoo would resolve with self.ref().
 *
 * Odoo keys _get_eg_res_company by self.env.company.id; the mapping targets
 * the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type EgTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type EgTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean | number }
  | { readonly kind: 'text'; readonly value: EgTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: EgTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type EgTemplateFieldValues = Readonly<Record<string, EgTemplateDefaultValue>>;

/**
 * The EG template defaults. `company` applies to the loaded company;
 * `accounts` and `journals` are keyed by their Odoo template xmlid.
 */
export interface EgChartTemplateDefaults {
  /** `_get_eg_template_data` `code_digits`: account codes have 6 digits. */
  readonly codeDigits: string;
  /** `_get_eg_res_company` (template_eg.py:15-42). */
  readonly company: EgTemplateFieldValues;
  /** `_get_eg_account_account` (template_eg.py:67-82), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, EgTemplateFieldValues>>;
  /** `_get_eg_account_journal` (template_eg.py:44-65), keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, EgTemplateFieldValues>>;
}

const literal = (value: string | boolean | number): EgTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: EgTranslatedText): EgTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: EgTemplateRefModel, xmlid: string): EgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_eg.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped EG bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function egChartTemplateDefaults(
  accounts: readonly EgAccountBundleRow[] = EG_ACCOUNTS,
  taxes: readonly EgTaxBundleRow[] = EG_TAXES,
  taxGroups: readonly EgTaxGroupBundleRow[] = EG_TAX_GROUPS,
): EgChartTemplateDefaults {
  const defaults: EgChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: ref('res.country', 'base.eg'),
      bankAccountCodePrefix: literal('160'),
      transferAccountId: ref('account.account', 'egy_account_160700'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'egy_account_150200'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'egy_account_510200'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'egy_account_430700'),
      accountJournalSuspenseAccountId: ref('account.account', 'egy_account_160103'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'egy_account_430800'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'egy_account_510400'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'egy_account_990100'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'egy_account_990200'),
      accountSaleTaxId: ref('account.tax', 'eg_standard_sale_14'),
      accountPurchaseTaxId: ref('account.tax', 'eg_standard_purchase_14'),
      expenseAccountId: ref('account.account', 'egy_account_424800'),
      incomeAccountId: ref('account.account', 'egy_account_500100'),
      receivableAccountId: ref('account.account', 'egy_account_150100'),
      payableAccountId: ref('account.account', 'egy_account_220100'),
      taxCalculationRoundingMethod: literal('round_per_line'),
      accountCashBasisBaseAccountId: ref('account.account', 'egy_account_210802'),
      accountStockValuationId: ref('account.account', 'egy_account_120100'),
      deferredExpenseAccountId: ref('account.account', 'egy_account_131300'),
      deferredRevenueAccountId: ref('account.account', 'egy_account_230100'),
    },
    accounts: {
      egy_account_110800: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_110800'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424000'),
      },
      egy_account_111000: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_111000'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424100'),
      },
      egy_account_111200: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_111200'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424200'),
      },
      egy_account_110200: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_110200'),
        assetExpenseAccountId: ref('account.account', 'egy_account_411902'),
      },
      egy_account_110300: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_110300'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424300'),
      },
      egy_account_110400: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_110400'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424400'),
      },
      egy_account_111600: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_111600'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424500'),
      },
      egy_account_110500: {
        assetDepreciationAccountId: ref('account.account', 'egy_account_110500'),
        assetExpenseAccountId: ref('account.account', 'egy_account_424600'),
      },
      egy_account_120100: {
        accountStockExpenseId: ref('account.account', 'egy_account_400300'),
        accountStockVariationId: ref('account.account', 'egy_account_400400'),
      },
    },
    journals: {
      tax_adjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        sequence: literal(10),
        showOnDashboard: literal(true),
      },
      ifrs: {
        name: text({ en_US: 'IFRS 16' }),
        code: literal('IFRS'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      bank: { defaultAccountId: ref('account.account', 'egy_account_160100') },
    },
  };
  assertEgTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertEgTemplateTargets(
  defaults: EgChartTemplateDefaults,
  accounts: readonly EgAccountBundleRow[],
  taxes: readonly EgTaxBundleRow[],
  taxGroups: readonly EgTaxGroupBundleRow[],
): void {
  // base.eg has no EG bundle row of its own; the tax groups declare the EG
  // country (their country_id is base.eg), so their codes are the evidence.
  const known: Readonly<Record<EgTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => 'base.' + row.countryCode.toLowerCase())),
  };
  const visit = (where: string, fields: EgTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new EgLocalizationError(
          'unknown_template_default_target',
          'unknown_template_default_target: ' +
            where +
            '.' +
            field +
            ' -> ' +
            value.model +
            ' ' +
            value.xmlid,
        );
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit('account.' + xmlid, fields);
  }
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit('journal.' + xmlid, fields);
  }
}

/** One outstanding-account definition of `_create_outstanding_accounts`. */
export interface EgOutstandingAccount {
  readonly xmlid: string;
  readonly name: EgTranslatedText;
  readonly parentXmlid: string;
  readonly prefix: string;
  readonly codeDigits: string;
  readonly accountType: 'asset_current';
  readonly reconcile: true;
}

/**
 * account.chart.template.company_xmlid (account/models/chart_template.py:
 * 1267-1271): an xmlid that already has a module prefix is returned as is,
 * otherwise it is namespaced by the company id under the account module.
 */
export function chartCompanyXmlid(xmlid: string, companyId: bigint | number | string): string {
  return xmlid.includes('.') ? xmlid : 'account.' + companyId + '_' + xmlid;
}

/**
 * The two accounts l10n_eg's `_create_outstanding_accounts` override loads
 * (models/template_eg.py:84-114): fixed parent egy_account_150000 and prefix
 * '150', the chart's code digits and the company-namespaced xmlids. The
 * `_load_records(noupdate=True)` write is ORM behavior and is not ported.
 */
export function egOutstandingAccounts(
  companyId: bigint | number | string,
  codeDigits: string,
): readonly EgOutstandingAccount[] {
  const definition = (xmlid: string, name: string): EgOutstandingAccount => ({
    xmlid: chartCompanyXmlid(xmlid, companyId),
    name: { en_US: name },
    parentXmlid: 'egy_account_150000',
    prefix: '150',
    codeDigits,
    accountType: 'asset_current',
    reconcile: true,
  });
  return [
    definition('account_journal_payment_debit_account_id', 'Outstanding Receipts'),
    definition('account_journal_payment_credit_account_id', 'Outstanding Payments'),
  ];
}
