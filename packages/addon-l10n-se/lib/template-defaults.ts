import {
  SE_ACCOUNTS,
  SE_TAX_GROUPS,
  SE_TAXES,
  type SeAccountBundleRow,
  type SeChartVariant,
  type SeTaxBundleRow,
  type SeTaxGroupBundleRow,
} from './bundle';

/**
 * Chart-template defaults of l10n_se's template_se.py, template_se_K2.py and
 * template_se_K3.py as pure data.
 *
 * Field names are Odoo's snake_case names, not a database mapping: this
 * package has no loader or Prisma schema. Odoo keys the company mapping by
 * self.env.company.id; the mapping targets the company being loaded, so the
 * id is the caller's.
 */
export type SeTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type SeTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: SeTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type SeTemplateFieldValues = Readonly<Record<string, SeTemplateDefaultValue>>;

export interface SeChartTemplateDefaults {
  /** _get_se_template_data code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** Template display name; null for the root se template. */
  readonly name: string | null;
  /** Parent template; null for the root se template. */
  readonly parent: SeChartVariant | null;
  /** The res.company defaults, keyed by Odoo field name. */
  readonly company: SeTemplateFieldValues;
}

const literal = (value: string): SeTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (model: SeTemplateRefModel, xmlid: string): SeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/** template_se.py:19-22 and template_se_K2.py:21-24 / template_se_K3.py:21-24. */
const companyPrefixes: SeTemplateFieldValues = {
  account_fiscal_country_id: ref('res.country', 'base.se'),
  bank_account_code_prefix: literal('193'),
  cash_account_code_prefix: literal('191'),
  transfer_account_code_prefix: literal('194'),
};

/** template_se.py:9-36. */
const SE_DEFAULTS: Readonly<Record<SeChartVariant, SeChartTemplateDefaults>> = {
  se: {
    codeDigits: '4', // template_se.py:12
    name: null,
    parent: null,
    company: {
      ...companyPrefixes, // template_se.py:19-22
      account_default_pos_receivable_account_id: ref('account.account', 'a1910'), // :23
      income_currency_exchange_account_id: ref('account.account', 'a3960'), // :24
      expense_currency_exchange_account_id: ref('account.account', 'a3960'), // :25
      account_journal_early_pay_discount_loss_account_id: ref('account.account', 'a9993'), // :26
      account_journal_early_pay_discount_gain_account_id: ref('account.account', 'a9994'), // :27
      account_sale_tax_id: ref('account.tax', 'sale_tax_25_goods'), // :28
      account_purchase_tax_id: ref('account.tax', 'purchase_tax_25_goods'), // :29
      expense_account_id: ref('account.account', 'a4000'), // :30
      income_account_id: ref('account.account', 'a30011'), // :31
      receivable_account_id: ref('account.account', 'a1510'), // :32
      payable_account_id: ref('account.account', 'a2440'), // :33
      account_stock_valuation_id: ref('account.account', 'a1410'), // :34
    },
  },
  se_K2: {
    codeDigits: '4', // template_se_K2.py:14
    name: 'Swedish BAS Chart of Account complete K2', // :12
    parent: 'se', // :13
    company: companyPrefixes, // :21-24
  },
  se_K3: {
    codeDigits: '4', // template_se_K3.py:14
    name: 'Swedish BAS Chart of Account complete K3', // :12
    parent: 'se_K2', // :13
    company: companyPrefixes, // :21-24
  },
};

export type SeTemplateDefaultsErrorCode = 'unknown_template_default_target';

/** A default points at an xmlid the shipped bundle does not define. */
export class SeTemplateDefaultsError extends Error {
  readonly code: SeTemplateDefaultsErrorCode;

  constructor(code: SeTemplateDefaultsErrorCode, message: string) {
    super(message);
    this.name = 'SeTemplateDefaultsError';
    this.code = code;
  }
}

export interface SeTemplateDefaultsBundle {
  readonly accounts?: Readonly<Record<SeChartVariant, readonly SeAccountBundleRow[]>>;
  readonly taxes?: readonly SeTaxBundleRow[];
  readonly taxGroups?: readonly SeTaxGroupBundleRow[];
}

/**
 * The defaults of one SE chart template. Every ref is checked against the
 * bundle and an unknown target throws SeTemplateDefaultsError instead of
 * returning a dangling default (fail closed, like Odoo's ref() raising).
 */
export function seChartTemplateDefaults(
  variant: SeChartVariant = 'se',
  bundle: SeTemplateDefaultsBundle = {},
): SeChartTemplateDefaults {
  const defaults = SE_DEFAULTS[variant];
  const accounts = bundle.accounts ?? SE_ACCOUNTS;
  const taxes = bundle.taxes ?? SE_TAXES;
  const taxGroups = bundle.taxGroups ?? SE_TAX_GROUPS;
  const known: Readonly<Record<SeTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts[variant].map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    // base.se has no SE bundle row of its own; the tax groups declare the
    // country (country_id base.se), so their codes are the evidence.
    'res.country': new Set(taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new SeTemplateDefaultsError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${variant}.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
  return defaults;
}
