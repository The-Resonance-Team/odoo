import {
  IL_ACCOUNTS,
  IL_TAX_GROUPS,
  IL_TAXES,
  type IlAccountBundleRow,
  type IlTaxBundleRow,
  type IlTaxGroupBundleRow,
  type IlTranslatedText,
} from './bundle';
import { IlTemplateError } from './errors';

/**
 * Chart-template defaults of l10n_il models/template_il.py as pure data.
 *
 * Keys are Odoo field names, because this package has no storage target: a
 * caller maps them onto its own rows. Refs are Odoo xmlids in the l10n_il
 * module (or base for the country), exactly as template_il.py writes them.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type IlTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type IlTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: IlTranslatedText }
  | { readonly kind: 'ref'; readonly model: IlTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type IlTemplateFieldValues = Readonly<Record<string, IlTemplateDefaultValue>>;

export interface IlChartTemplateDefaults {
  /** `_get_il_template_data` `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** `_get_il_res_company`, keyed by Odoo field name. */
  readonly company: IlTemplateFieldValues;
  /** `_get_il_account_account`, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, IlTemplateFieldValues>>;
}

const literal = (value: string | boolean): IlTemplateDefaultValue => ({
  kind: 'literal',
  value,
});

const ref = (model: IlTemplateRefModel, xmlid: string): IlTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Every default of template_il.py (42 lines) with its xmlid target.
 *
 * The bundle arguments exist for the fail-closed check: with the shipped IL
 * bundle every target resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function ilChartTemplateDefaults(
  accounts: readonly IlAccountBundleRow[] = IL_ACCOUNTS,
  taxes: readonly IlTaxBundleRow[] = IL_TAXES,
  taxGroups: readonly IlTaxGroupBundleRow[] = IL_TAX_GROUPS,
): IlChartTemplateDefaults {
  const defaults: IlChartTemplateDefaults = {
    codeDigits: '6',
    company: {
      // _get_il_res_company, template_il.py:19-32
      account_fiscal_country_id: ref('res.country', 'base.il'),
      bank_account_code_prefix: literal('1014'),
      cash_account_code_prefix: literal('1015'),
      transfer_account_code_prefix: literal('1017'),
      account_default_pos_receivable_account_id: ref('account.account', 'il_account_101201'),
      income_currency_exchange_account_id: ref('account.account', 'il_account_201000'),
      expense_currency_exchange_account_id: ref('account.account', 'il_account_202100'),
      account_sale_tax_id: ref('account.tax', 'il_vat_sales_18'),
      account_purchase_tax_id: ref('account.tax', 'il_vat_inputs_18'),
      expense_account_id: ref('account.account', 'il_account_212200'),
      income_account_id: ref('account.account', 'il_account_200000'),
      receivable_account_id: ref('account.account', 'il_account_101200'),
      payable_account_id: ref('account.account', 'il_account_111100'),
      account_stock_valuation_id: ref('account.account', 'il_account_101140'),
    },
    accounts: {
      // _get_il_account_account, template_il.py:36-42
      il_account_101140: {
        account_stock_variation_id: ref('account.account', 'il_account_201000'),
      },
    },
  };
  assertIlTemplateTargets(defaults, accounts, taxes, taxGroups);
  return defaults;
}

function assertIlTemplateTargets(
  defaults: IlChartTemplateDefaults,
  accounts: readonly IlAccountBundleRow[],
  taxes: readonly IlTaxBundleRow[],
  taxGroups: readonly IlTaxGroupBundleRow[],
): void {
  // The tax groups declare the Israeli country (country_id base.il); there is
  // no country row in the IL bundle.
  const known: Readonly<Record<IlTemplateRefModel, ReadonlySet<string>>> = {
    'account.account': new Set(accounts.map((row) => row.xmlid)),
    'account.tax': new Set(taxes.map((row) => row.xmlid)),
    'res.country': new Set(
      taxGroups.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    ),
  };
  const unknown: string[] = [];
  const visit = (where: string, fields: IlTemplateFieldValues): void => {
    for (const [fieldName, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      if (!known[value.model].has(value.xmlid)) {
        unknown.push(`${where}.${fieldName} -> ${value.model} ${value.xmlid}`);
      }
    }
  };
  visit('company', defaults.company);
  for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
  if (unknown.length > 0) {
    throw new IlTemplateError(
      'unknown_template_default_target',
      `unknown_template_default_target: ${unknown.join('; ')}`,
    );
  }
}
