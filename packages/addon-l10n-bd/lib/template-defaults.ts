import { BD_CODE_DIGITS } from './accounts';
import {
  BD_ACCOUNTS,
  BD_TAX_GROUPS,
  BD_TAXES,
  type BdAccountBundleRow,
  type BdTaxBundleRow,
  type BdTaxGroupBundleRow,
  type BdTranslatedText,
} from './bundle';
import { BdTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_bd template_bd.py as pure data.
 *
 * Keys are the Odoo field names in camelCase (the same convention as the other
 * localization packages). The mapping is what a loader applies to
 * res.company, account.account and account.journal rows; nothing here writes.
 *
 * Odoo keys _get_bd_res_company by self.env.company.id; the mapping targets the
 * company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type BdTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type BdTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'text'; readonly value: BdTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: BdTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type BdTemplateFieldValues = Readonly<Record<string, BdTemplateDefaultValue>>;

/**
 * The Bangladesh template defaults. `company` applies to the loaded company,
 * `accounts` is keyed by account-module template xmlid, and `journals` by the
 * journal xmlid the template declares.
 */
export interface BdChartTemplateDefaults {
  /** Not set by l10n_bd: the chart default 6 applies (chart_template.py:462, 549). */
  readonly codeDigits: string;
  /** `_get_bd_template_data` returns {} (template_bd.py:9-11). */
  readonly templateData: Readonly<Record<string, string>>;
  /** `_get_bd_res_company` (template_bd.py:13-41). */
  readonly company: BdTemplateFieldValues;
  /** `_get_bd_account_account` (template_bd.py:61-73). */
  readonly accounts: Readonly<Record<string, BdTemplateFieldValues>>;
  /** `_get_bd_account_journal` (template_bd.py:43-52). */
  readonly journals: Readonly<Record<string, BdTemplateFieldValues>>;
  /** `_get_account_parent_xmlid` override (template_bd.py:54-59). */
  readonly accountParentXmlidByCodePrefix: Readonly<Record<string, string>>;
}

const literal = (value: string | number | boolean): BdTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: BdTranslatedText): BdTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: BdTemplateRefModel, xmlid: string): BdTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The only code prefix l10n_bd maps to a parent: the bank/cash prefix '1111'
 * points at the Cash & Cash Equivalents group (template_bd.py:54-59). For
 * template 'bd' every other prefix resolves to nothing, never to super.
 */
export const BD_ACCOUNT_PARENT_XMLID_BY_CODE_PREFIX: Readonly<Record<string, string>> =
  Object.freeze({
    '1111': 'l10n_bd_group_111',
  });

/**
 * Every default of template_bd.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped BD bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function bdChartTemplateDefaults(
  accounts: readonly BdAccountBundleRow[] = BD_ACCOUNTS,
  taxes: readonly BdTaxBundleRow[] = BD_TAXES,
  taxGroups: readonly BdTaxGroupBundleRow[] = BD_TAX_GROUPS,
): BdChartTemplateDefaults {
  const defaults: BdChartTemplateDefaults = {
    codeDigits: String(BD_CODE_DIGITS),
    templateData: {},
    company: {
      // template_bd.py:17-39
      accountFiscalCountryId: ref('res.country', 'base.bd'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1111'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'l10n_bd_112200'),
      accountJournalSuspenseAccountId: ref('account.account', 'l10n_bd_111400'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'l10n_bd_700020'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'l10n_bd_820070'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'l10n_bd_700010'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'l10n_bd_820020'),
      transferAccountId: ref('account.account', 'l10n_bd_111500'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'l10n_bd_610330'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'l10n_bd_700030'),
      deferredRevenueAccountId: ref('account.account', 'l10n_bd_214010'),
      deferredExpenseAccountId: ref('account.account', 'l10n_bd_114150'),
      fiscalyearLastMonth: literal('6'),
      fiscalyearLastDay: literal(30),
      accountSaleTaxId: ref('account.tax', 'bd_sale_tax_vat_15'),
      accountPurchaseTaxId: ref('account.tax', 'bd_purchase_tax_vat_15'),
      incomeAccountId: ref('account.account', 'l10n_bd_400100'),
      expenseAccountId: ref('account.account', 'l10n_bd_610010'),
      receivableAccountId: ref('account.account', 'l10n_bd_112100'),
      payableAccountId: ref('account.account', 'l10n_bd_211010'),
      accountStockValuationId: ref('account.account', 'l10n_bd_115300'),
    },
    accounts: {
      // template_bd.py:64-66
      l10n_bd_115300: {
        accountStockVariationId: ref('account.account', 'l10n_bd_820040'),
      },
      // template_bd.py:67-72: each asset account names its accumulated
      // depreciation and its depreciation expense account.
      l10n_bd_121200: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_121300'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810100'),
      },
      l10n_bd_121400: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_121500'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810200'),
      },
      l10n_bd_121600: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_121700'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810300'),
      },
      l10n_bd_121800: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_121900'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810400'),
      },
      l10n_bd_122100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_122200'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810500'),
      },
      l10n_bd_123100: {
        assetDepreciationAccountId: ref('account.account', 'l10n_bd_123200'),
        assetExpenseAccountId: ref('account.account', 'l10n_bd_810600'),
      },
    },
    journals: {
      // template_bd.py:45-51
      taxAdjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        showOnDashboard: literal(true),
      },
    },
    accountParentXmlidByCodePrefix: BD_ACCOUNT_PARENT_XMLID_BY_CODE_PREFIX,
  };
  assertBdTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * `_get_account_parent_xmlid` (template_bd.py:54-59): for template 'bd' the
 * code-prefix table decides, and a miss is null; for any other template the
 * inherited implementation runs (the base returns null,
 * chart_template.py:889-890). The override never falls back to super for 'bd'.
 */
export function bdAccountParentXmlid(
  codePrefix: string,
  templateCode: string,
  superImpl: (codePrefix: string, templateCode: string) => string | null = () => null,
): string | null {
  if (templateCode === 'bd') {
    return BD_ACCOUNT_PARENT_XMLID_BY_CODE_PREFIX[codePrefix] ?? null;
  }
  return superImpl(codePrefix, templateCode);
}

function assertBdTemplateTargets(
  defaults: BdChartTemplateDefaults,
  accounts: readonly BdAccountBundleRow[],
  taxes: readonly BdTaxBundleRow[],
  taxGroups: readonly BdTaxGroupBundleRow[],
): void {
  // base.bd has no BD bundle row of its own; the tax groups declare the BD
  // country (their country_id is base.bd), so their codes are the evidence.
  const known: Readonly<Record<BdTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: BdTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new BdTemplateError(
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
  for (const xmlid of Object.values(defaults.accountParentXmlidByCodePrefix)) {
    if (!known['account.account'].has(xmlid)) {
      throw new BdTemplateError(
        'unknown_template_default_target',
        `unknown_template_default_target: accountParentXmlidByCodePrefix -> account.account ${xmlid}`,
      );
    }
  }
}
