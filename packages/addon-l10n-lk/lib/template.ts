// Pure port of the Sri Lanka chart-template defaults.
// Source: odoo-old/addons/l10n_lk/models/template_lk.py:8-76.
// This package has no loader: the mapping is exposed as data and the caller
// applies it. Keys are Odoo field names on res.company, account.account and
// account.journal; no storage mapping is claimed.

import {
  LK_ACCOUNTS,
  LK_TAX_GROUPS,
  LK_TAXES,
  type LkAccountBundleRow,
  type LkTaxBundleRow,
  type LkTaxGroupBundleRow,
  type LkTranslatedText,
} from './bundle';

/** A template default's target model, referenced by its Odoo xmlid. */
export type LkTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type LkTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'text'; readonly value: LkTranslatedText }
  | { readonly kind: 'ref'; readonly model: LkTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type LkTemplateFieldValues = Readonly<Record<string, LkTemplateDefaultValue>>;

/**
 * The LK template defaults. `company` applies to the loaded company; `accounts`
 * is keyed by account xmlid and `journals` by the generic bank/cash journal
 * xmlids (template_lk.py keys them 'bank' and 'cash', not LK bundle rows).
 */
export interface LkChartTemplateDefaults {
  /** _get_lk_template_data code_digits (template_lk.py:10-13). */
  readonly codeDigits: string;
  /** _get_lk_res_company (template_lk.py:16-43). */
  readonly company: LkTemplateFieldValues;
  /** _get_lk_account_journal (template_lk.py:45-54). */
  readonly journals: Readonly<Record<string, LkTemplateFieldValues>>;
  /** _get_lk_account_account (template_lk.py:56-67), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, LkTemplateFieldValues>>;
}

/** A template ref that the supplied bundle does not contain. */
export class LkTemplateTargetError extends Error {
  readonly code = 'unknown_template_default_target';

  constructor(message: string) {
    super(message);
    this.name = 'LkTemplateTargetError';
  }
}

const literal = (value: string): LkTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: LkTranslatedText): LkTemplateDefaultValue => ({ kind: 'text', value });
const ref = (model: LkTemplateRefModel, xmlid: string): LkTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const account = (xmlid: string): LkTemplateDefaultValue => ref('account.account', xmlid);
const tax = (xmlid: string): LkTemplateDefaultValue => ref('account.tax', xmlid);
const country = (xmlid: string): LkTemplateDefaultValue => ref('res.country', xmlid);

/**
 * Every default of template_lk.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped LK bundle every target
 * resolves, and a bundle missing one throws LkTemplateTargetError instead of
 * returning a dangling default.
 */
export function lkChartTemplateDefaults(
  accounts: readonly LkAccountBundleRow[] = LK_ACCOUNTS,
  taxes: readonly LkTaxBundleRow[] = LK_TAXES,
  taxGroups: readonly LkTaxGroupBundleRow[] = LK_TAX_GROUPS,
): LkChartTemplateDefaults {
  const defaults: LkChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      accountFiscalCountryId: country('base.lk'),
      bankAccountCodePrefix: literal('1101'),
      cashAccountCodePrefix: literal('1102'),
      transferAccountCodePrefix: literal('1106'),
      transferAccountId: account('l10n_lk_110600'),
      accountDefaultPosReceivableAccountId: account('l10n_lk_120200'),
      incomeCurrencyExchangeAccountId: account('l10n_lk_420200'),
      expenseCurrencyExchangeAccountId: account('l10n_lk_521000'),
      accountJournalSuspenseAccountId: account('l10n_lk_110300'),
      defaultCashDifferenceExpenseAccountId: account('l10n_lk_521400'),
      defaultCashDifferenceIncomeAccountId: account('l10n_lk_420400'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_lk_521600'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_lk_420500'),
      accountSaleTaxId: tax('l10n_lk_tax_sale_18'),
      accountPurchaseTaxId: tax('l10n_lk_tax_purchase_18'),
      deferredExpenseAccountId: account('l10n_lk_120700'),
      deferredRevenueAccountId: account('l10n_lk_210300'),
      incomeAccountId: account('l10n_lk_410100'),
      expenseAccountId: account('l10n_lk_510200'),
      receivableAccountId: account('l10n_lk_120100'),
      payableAccountId: account('l10n_lk_210100'),
      accountStockValuationId: account('l10n_lk_130400'),
    },
    journals: {
      bank: { defaultAccountId: account('l10n_lk_110100') },
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: account('l10n_lk_110200'),
      },
    },
    accounts: {
      l10n_lk_130400: { accountStockVariationId: account('l10n_lk_510500') },
      l10n_lk_140200: {
        assetDepreciationAccountId: account('l10n_lk_140210'),
        assetExpenseAccountId: account('l10n_lk_610100'),
      },
      l10n_lk_140300: {
        assetDepreciationAccountId: account('l10n_lk_140310'),
        assetExpenseAccountId: account('l10n_lk_610200'),
      },
      l10n_lk_140400: {
        assetDepreciationAccountId: account('l10n_lk_140410'),
        assetExpenseAccountId: account('l10n_lk_610300'),
      },
      l10n_lk_140500: {
        assetDepreciationAccountId: account('l10n_lk_140510'),
        assetExpenseAccountId: account('l10n_lk_610400'),
      },
      l10n_lk_140600: {
        assetDepreciationAccountId: account('l10n_lk_140610'),
        assetExpenseAccountId: account('l10n_lk_610500'),
      },
      l10n_lk_150100: {
        assetDepreciationAccountId: account('l10n_lk_150110'),
        assetExpenseAccountId: account('l10n_lk_610600'),
      },
      l10n_lk_155200: {
        assetDepreciationAccountId: account('l10n_lk_155210'),
        assetExpenseAccountId: account('l10n_lk_610700'),
      },
      l10n_lk_160200: {
        assetDepreciationAccountId: account('l10n_lk_160210'),
        assetExpenseAccountId: account('l10n_lk_610800'),
      },
    },
  };
  assertLkTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

/**
 * _get_account_parent_xmlid (template_lk.py:69-76): bank, cash and transfer
 * accounts hang under 110000. Null means no LK override, so the caller uses
 * the standard implementation.
 */
export function lkAccountParentXmlid(codePrefix: string, templateCode = 'lk'): string | null {
  if (templateCode !== 'lk') {
    return null;
  }
  return (
    {
      '1101': 'l10n_lk_110000',
      '1102': 'l10n_lk_110000',
      '1106': 'l10n_lk_110000',
    }[codePrefix] ?? null
  );
}

function assertLkTemplateTargets(
  defaults: LkChartTemplateDefaults,
  accounts: readonly LkAccountBundleRow[],
  taxes: readonly LkTaxBundleRow[],
  taxGroups: readonly LkTaxGroupBundleRow[],
): void {
  // base.lk has no bundle row of its own; the tax groups declare the LK
  // country (their country_id is base.lk), so their codes are the evidence.
  const known: Readonly<Record<LkTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: LkTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new LkTemplateTargetError(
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
