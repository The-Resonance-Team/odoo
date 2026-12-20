// Pure port of the l10n_mx chart-template extension.
//
// Source: odoo-old/addons/l10n_mx/models/template_mx.py (Odoo 20). The
// @template decorators register ORM defaults for the 'mx' chart; this module
// carries the same values as plain data. Applying them to chart, account,
// journal and company rows stays with the ledger.
//
// Field names are Odoo's snake_case names, not a database schema, so the
// mapping can be compared line by line with template_mx.py.
import {
  MX_ACCOUNTS,
  MX_TAXES,
  MX_TAX_GROUPS,
  type MxAccountBundleRow,
  type MxTaxBundleRow,
  type MxTaxGroupBundleRow,
  type MxTranslatedText,
} from './bundle';
import { MxPortError } from './errors';
import { isMexicoCountryCode, MX_CHART_TEMPLATE_CODE } from './mexico';

/** A template default's target model, referenced by its Odoo xmlid. */
export type MxTemplateRefModel =
  | 'account.account'
  | 'account.tax'
  | 'account.journal'
  | 'res.country';

/** One value of a chart-template default. */
export type MxTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: MxTranslatedText }
  | { readonly kind: 'ref'; readonly model: MxTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type MxTemplateFieldValues = Readonly<Record<string, MxTemplateDefaultValue>>;

/**
 * The MX template defaults. `company` applies to the loaded company;
 * `journals` and `accounts` are keyed by their l10n_mx template xmlid.
 */
export interface MxChartTemplateDefaults {
  /** `_get_mx_template_data` `code_digits`: account codes are padded to 9. */
  readonly codeDigits: string;
  /** `_get_account_parent_xmlid` for template 'mx', keyed by account code prefix. */
  readonly accountParentXmlids: Readonly<Record<string, string>>;
  /** `_get_mx_res_company`, the values of the loaded company. */
  readonly company: MxTemplateFieldValues;
  /** `_get_mx_account_journal`, keyed by journal xmlid. */
  readonly journals: Readonly<Record<string, MxTemplateFieldValues>>;
  /** `_get_mx_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, MxTemplateFieldValues>>;
}

/** A cash-difference account `_get_accounts_data_values` adds for MX companies. */
export interface MxCashDifferenceAccountDefault {
  readonly field:
    | 'default_cash_difference_income_account_id'
    | 'default_cash_difference_expense_account_id';
  readonly name: MxTranslatedText;
  /** Account template xmlid resolved from the code prefix by `_get_account_parent_id`. */
  readonly parentXmlid: string;
  readonly code: string;
}

const literal = (value: string | boolean): MxTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: MxTranslatedText): MxTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): MxTemplateDefaultValue => ref('account.account', xmlid);
const ref = (model: MxTemplateRefModel, xmlid: string): MxTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The `_get_account_parent_xmlid` override for template 'mx'
 * (template_mx.py:15-26). Other templates keep Odoo's super() mapping, which is
 * account base data outside this addon, so they return null here.
 */
export const MX_ACCOUNT_PARENT_XMLIDS: Readonly<Record<string, string>> = {
  '102.01.0': 'account_subgroup_bancos_nacionales',
  '101.01.0': 'account_subgroup_caja_y_efectivo',
  '102.01.01': 'account_subgroup_bancos_nacionales',
  '403.01': 'account_subgroup_otros_ingresos_1',
  '601.84': 'account_subgroup_otros_gastos_generales',
};

/** `_get_account_parent_xmlid` for the 'mx' template; null for any other template. */
export function mxAccountParentXmlid(
  codePrefix: string,
  templateCode: string = MX_CHART_TEMPLATE_CODE,
): string | null {
  if (templateCode !== MX_CHART_TEMPLATE_CODE) return null;
  return MX_ACCOUNT_PARENT_XMLIDS[codePrefix] ?? null;
}

/**
 * The two account defaults `_get_accounts_data_values` merges for a company
 * whose fiscal country is Mexico, else none (template_mx.py:73-89).
 *
 * Odoo's income name is wrapped in `_()` and the expense name is not; both are
 * returned as the en_US msgid only, because the .po translations are not
 * carried by this pure port.
 */
export function mxCashDifferenceAccountDefaults(
  fiscalCountryCode: string | null | undefined,
): readonly MxCashDifferenceAccountDefault[] {
  if (!isMexicoCountryCode(fiscalCountryCode)) return [];
  return [
    {
      field: 'default_cash_difference_income_account_id',
      name: { en_US: 'Other Income' },
      parentXmlid: mxAccountParentXmlid('403.01') as string,
      code: '403.01.01',
    },
    {
      field: 'default_cash_difference_expense_account_id',
      name: { en_US: 'Cash Difference Loss' },
      parentXmlid: mxAccountParentXmlid('601.84') as string,
      code: '601.84.02',
    },
  ];
}

/**
 * Every default of template_mx.py: `_get_mx_template_data` (:10-12),
 * `_get_mx_res_company` (:28-56), `_get_mx_account_journal` (:58-71) and
 * `_get_mx_account_account` (:91-104).
 *
 * The bundle arguments exist for the fail-closed check: with the shipped MX
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function mxChartTemplateDefaults(
  accounts: readonly MxAccountBundleRow[] = MX_ACCOUNTS,
  taxes: readonly MxTaxBundleRow[] = MX_TAXES,
  taxGroups: readonly MxTaxGroupBundleRow[] = MX_TAX_GROUPS,
): MxChartTemplateDefaults {
  const journals: Record<string, MxTemplateFieldValues> = {
    // template_mx.py:58-71
    cbmx: {
      type: literal('general'),
      name: text({ en_US: 'Effectively Paid' }),
      code: literal('CBMX'),
      default_account_id: account('cuenta118_01'),
      show_on_dashboard: literal(true),
    },
    cash: {
      name: text({ en_US: 'Cash' }),
      type: literal('cash'),
    },
  };
  const defaults: MxChartTemplateDefaults = {
    // template_mx.py:10-12
    codeDigits: '9',
    accountParentXmlids: MX_ACCOUNT_PARENT_XMLIDS,
    // template_mx.py:28-56
    company: {
      display_invoice_amount_total_words: literal(true),
      anglo_saxon_accounting: literal(true),
      account_fiscal_country_id: ref('res.country', 'base.mx'),
      bank_account_code_prefix: literal('102.01.0'),
      cash_account_code_prefix: literal('101.01.0'),
      transfer_account_code_prefix: literal('102.01.01'),
      account_default_pos_receivable_account_id: account('cuenta105_02'),
      income_currency_exchange_account_id: account('cuenta702_01'),
      expense_currency_exchange_account_id: account('cuenta701_01'),
      deferred_expense_account_id: account('cuenta173_01'),
      account_journal_early_pay_discount_loss_account_id: account('cuenta402_01'),
      account_journal_early_pay_discount_gain_account_id: account('cuenta503_01'),
      tax_cash_basis_journal_id: ref('account.journal', 'cbmx'),
      account_sale_tax_id: ref('account.tax', 'tax12'),
      account_purchase_tax_id: ref('account.tax', 'tax14'),
      expense_account_id: account('cuenta601_84'),
      income_account_id: account('cuenta401_01'),
      receivable_account_id: account('cuenta105_01'),
      payable_account_id: account('cuenta201_01'),
      account_cash_basis_base_account_id: account('cuenta801_01_99'),
      l10n_mx_income_return_discount_account_id: account('cuenta402_01'),
      l10n_mx_income_re_invoicing_account_id: account('cuenta402_04'),
      account_stock_valuation_id: account('cuenta115_01'),
    },
    journals,
    // template_mx.py:91-104
    accounts: {
      cuenta115_01: { account_stock_variation_id: account('cuenta501_02') },
      cuenta153_01_01: {
        asset_depreciation_account_id: account('cuenta171_02_01'),
        asset_expense_account_id: account('cuenta613_02_01'),
      },
      cuenta154_01_01: {
        asset_depreciation_account_id: account('cuenta171_03_01'),
        asset_expense_account_id: account('cuenta613_03_01'),
      },
      cuenta155_01_01: {
        asset_depreciation_account_id: account('cuenta171_04_01'),
        asset_expense_account_id: account('cuenta613_04_01'),
      },
      cuenta156_01_01: {
        asset_depreciation_account_id: account('cuenta171_05_01'),
        asset_expense_account_id: account('cuenta613_05_01'),
      },
      cuenta168_01_01: {
        asset_depreciation_account_id: account('cuenta171_16_01'),
        asset_expense_account_id: account('cuenta613_16_01'),
      },
      cuenta169_01_01: {
        asset_depreciation_account_id: account('cuenta171_18_01'),
        asset_expense_account_id: account('cuenta613_18_01'),
      },
      cuenta170_01_01: {
        asset_depreciation_account_id: account('cuenta171_17_01'),
        asset_expense_account_id: account('cuenta613_17_01'),
      },
      cuenta173_01: {
        asset_depreciation_account_id: account('cuenta183_01_01'),
        asset_expense_account_id: account('cuenta614_01_01'),
      },
      cuenta179_01_01: {
        asset_depreciation_account_id: account('cuenta183_07_01'),
        asset_expense_account_id: account('cuenta614_07_01'),
      },
    },
  };
  assertMxTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertMxTemplateTargets(
  defaults: MxChartTemplateDefaults,
  accounts: readonly MxAccountBundleRow[],
  taxes: readonly MxTaxBundleRow[],
  taxGroups: readonly MxTaxGroupBundleRow[],
): void {
  // base.mx is not an l10n_mx record; the tax groups declare the MX country,
  // so their country codes are the evidence that base.mx exists.
  const known: Readonly<Record<MxTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'account.journal': new Set(Object.keys(defaults.journals)),
    'res.country': new Set(taxGroups.map((row) => 'base.' + (row.countryCode ?? '').toLowerCase())),
  };
  const visit = (where: string, fields: MxTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        throw new MxPortError(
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
  for (const [xmlid, fields] of Object.entries(defaults.journals)) {
    visit('journal.' + xmlid, fields);
  }
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    if (!known['account.account'].has(xmlid)) {
      throw new MxPortError(
        'unknown_template_default_target',
        'unknown_template_default_target: account.' + xmlid + ' is not in the bundle',
      );
    }
    visit('account.' + xmlid, fields);
  }
}
