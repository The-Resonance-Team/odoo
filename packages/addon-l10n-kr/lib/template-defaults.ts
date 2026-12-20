import {
  KR_ACCOUNTS,
  KR_TAX_GROUPS,
  type KrAccountBundleRow,
  type KrTaxGroupBundleRow,
  type KrTranslatedText,
} from './bundle';

/**
 * Chart-template defaults of l10n_kr template_kr.py as pure data.
 *
 * There is no database loader in this package: this module only exposes the
 * mapping a caller would apply to res.company, account.account and
 * account.journal rows. Keys are Odoo field names (the source sets them
 * directly); the doc comments name the Odoo method each row comes from.
 *
 * Odoo keys _get_kr_res_company by self.env.company.id (template_kr.py:18);
 * the mapping targets the company being loaded, so the id is the caller's.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type KrTemplateRefModel = 'account.account' | 'res.country';

/** One value of a chart-template default. */
export type KrTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: KrTranslatedText }
  | {
      readonly kind: 'ref';
      readonly model: KrTemplateRefModel;
      readonly xmlid: string;
    };

/** A row's field-name to default-value mapping. */
export type KrTemplateFieldValues = Readonly<Record<string, KrTemplateDefaultValue>>;

/**
 * The KR template defaults. `company` applies to the loaded company,
 * `accounts` and `journals` are keyed by their account-module template xmlid.
 */
export interface KrChartTemplateDefaults {
  /** _get_kr_template_data code_digits (template_kr.py:9-13): codes are padded to 6. */
  readonly codeDigits: string;
  /** _get_kr_res_company (template_kr.py:15-43). */
  readonly company: KrTemplateFieldValues;
  /** _get_kr_account_account (template_kr.py:67-80), keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, KrTemplateFieldValues>>;
  /** _get_kr_account_journal (template_kr.py:54-65). */
  readonly journals: Readonly<Record<string, KrTemplateFieldValues>>;
}

/**
 * The parent-account prefixes of _get_account_parent_xmlid's KR branch
 * (template_kr.py:45-52). For template 'kr' Odoo returns the mapping lookup
 * directly and never delegates to super(), so an unknown prefix yields None.
 */
export const KR_PARENT_ACCOUNT_XMLIDS: Readonly<Record<string, string>> = {
  '10110': 'l10n_kr_101100',
  '10114': 'l10n_kr_101100',
  '10118': 'l10n_kr_101100',
};

/** _get_account_parent_xmlid for template_code 'kr' (template_kr.py:45-52). */
export function krAccountParentXmlid(codePrefix: string): string | null {
  return KR_PARENT_ACCOUNT_XMLIDS[codePrefix] ?? null;
}

const literal = (value: string | boolean): KrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const text = (value: KrTranslatedText): KrTemplateDefaultValue => ({ kind: 'text', value });

const ref = (model: KrTemplateRefModel, xmlid: string): KrTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_kr.py with its xmlid target. The bundle arguments
 * exist for the fail-closed check: with the shipped KR bundle every target
 * resolves, and a bundle missing one throws instead of returning a dangling
 * default.
 */
export function krChartTemplateDefaults(
  accounts: readonly KrAccountBundleRow[] = KR_ACCOUNTS,
  taxGroups: readonly KrTaxGroupBundleRow[] = KR_TAX_GROUPS,
): KrChartTemplateDefaults {
  const defaults: KrChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      anglo_saxon_accounting: literal(true),
      receivable_account_id: ref('account.account', 'l10n_kr_103100'),
      payable_account_id: ref('account.account', 'l10n_kr_210210'),
      account_fiscal_country_id: ref('res.country', 'base.kr'),
      bank_account_code_prefix: literal('10114'),
      cash_account_code_prefix: literal('10110'),
      transfer_account_code_prefix: literal('10118'),
      account_default_pos_receivable_account_id: ref('account.account', 'l10n_kr_103110'),
      income_currency_exchange_account_id: ref('account.account', 'l10n_kr_906000'),
      expense_currency_exchange_account_id: ref('account.account', 'l10n_kr_956000'),
      account_journal_suspense_account_id: ref('account.account', 'l10n_kr_101170'),
      account_journal_early_pay_discount_loss_account_id: ref('account.account', 'l10n_kr_952000'),
      account_journal_early_pay_discount_gain_account_id: ref('account.account', 'l10n_kr_913000'),
      account_production_wip_account_id: ref('account.account', 'l10n_kr_115410'),
      account_production_wip_overhead_account_id: ref('account.account', 'l10n_kr_515000'),
      income_account_id: ref('account.account', 'l10n_kr_401000'),
      expense_account_id: ref('account.account', 'l10n_kr_451000'),
      transfer_account_id: ref('account.account', 'l10n_kr_101180'),
      account_stock_valuation_id: ref('account.account', 'l10n_kr_115210'),
      default_cash_difference_expense_account_id: ref('account.account', 'l10n_kr_965000'),
      default_cash_difference_income_account_id: ref('account.account', 'l10n_kr_914000'),
      deferred_expense_account_id: ref('account.account', 'l10n_kr_104110'),
      deferred_revenue_account_id: ref('account.account', 'l10n_kr_210960'),
    },
    accounts: {
      l10n_kr_115110: { account_stock_variation_id: ref('account.account', 'l10n_kr_451000') },
      l10n_kr_115210: { account_stock_variation_id: ref('account.account', 'l10n_kr_452000') },
      l10n_kr_115310: { account_stock_variation_id: ref('account.account', 'l10n_kr_453000') },
      l10n_kr_122210: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122211'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_820000'),
      },
      l10n_kr_122220: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122221'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_821000'),
      },
      l10n_kr_122230: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122231'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_822000'),
      },
      l10n_kr_122240: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122241'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_823000'),
      },
      l10n_kr_122250: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122251'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_824000'),
      },
      l10n_kr_122260: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_122261'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_825000'),
      },
      l10n_kr_124910: {
        asset_depreciation_account_id: ref('account.account', 'l10n_kr_124911'),
        asset_expense_account_id: ref('account.account', 'l10n_kr_826300'),
      },
    },
    journals: {
      bank: { default_account_id: ref('account.account', 'l10n_kr_101140') },
      cash: {
        // _('Cash') is the en_US source string; ko.po translation is not loaded.
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        default_account_id: ref('account.account', 'l10n_kr_101110'),
      },
    },
  };
  assertKrTemplateTargets(defaults, accounts, taxGroups);
  return defaults;
}

function assertKrTemplateTargets(
  defaults: KrChartTemplateDefaults,
  accounts: readonly KrAccountBundleRow[],
  taxGroups: readonly KrTaxGroupBundleRow[],
): void {
  // base.kr has no KR bundle row of its own; the tax groups declare the KR
  // country (their country_id is base.kr), so their codes are the evidence.
  const known: Readonly<Record<KrTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  const visit = (where: string, fields: KrTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new Error(
          `unknown template default target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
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
