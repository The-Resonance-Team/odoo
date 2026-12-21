import type { NgTranslatedText } from './bundle';

/**
 * Pure part of l10n_ng template_ng.py (71 lines): the chart-template mappings
 * it builds on top of the generic chart of accounts. There is no account data
 * of its own to load; everything here transforms generic-COA input.
 *
 * Odoo returns dictionaries of Odoo field names; the functions below keep the
 * same snake_case field names and values, so a caller applies them unchanged.
 */

/** Odoo's res.country xmlid for Nigeria, used for the company fiscal country. */
export const NG_FISCAL_COUNTRY_XMLID = 'base.ng';

/**
 * The four accounts template_ng.py:22-47 adds to the prefixed generic COA
 * (:22-27, :28-33, :34-40, :41-47). The receivable account is
 * named "Withholding Tax Payable" in Odoo too (a source copy-paste); the name
 * is kept verbatim rather than corrected.
 */
export interface NgWithholdingAccount {
  readonly xmlid: string;
  readonly name: NgTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  /** Odoo sets non_trade only on the payable and receivable accounts. */
  readonly nonTrade: true | null;
}

export const NG_WITHHOLDING_ACCOUNTS: readonly NgWithholdingAccount[] = [
  {
    xmlid: 'l10n_ng_withholding',
    name: { en_US: 'Withholding Tax on Purchases' },
    code: '252001',
    accountType: 'liability_current',
    reconcile: false,
    nonTrade: null,
  },
  {
    xmlid: 'l10n_ng_withholding_transitional',
    name: { en_US: 'Withholding Tax on Purchases - Transition Account' },
    code: '252002',
    accountType: 'liability_current',
    reconcile: true,
    nonTrade: null,
  },
  {
    xmlid: 'l10n_ng_withholding_payable',
    name: { en_US: 'Withholding Tax Payable' },
    code: '252003',
    accountType: 'liability_payable',
    reconcile: true,
    nonTrade: true,
  },
  {
    xmlid: 'l10n_ng_withholding_receivable',
    name: { en_US: 'Withholding Tax Payable' },
    code: '252004',
    accountType: 'asset_receivable',
    reconcile: true,
    nonTrade: true,
  },
];

/**
 * Fields template_ng.py:16-19 writes on the prefixed stock-valuation account:
 * the generic COA's own stock variation/expense accounts become NG-prefixed.
 */
export const NG_STOCK_VALUATION_ACCOUNT_LINKS: Readonly<Record<string, string>> = {
  account_stock_expense_id: 'l10n_ng_expense',
  account_stock_variation_id: 'l10n_ng_stock_variation',
};

/** A template record's field values, as _parse_csv builds them. */
export type NgTemplateValues = Readonly<Record<string, unknown>>;

/** Parsed chart-template data: xmlid -> field values. */
export type NgAccountTemplateData = Readonly<Record<string, NgTemplateValues>>;

export type NgTemplateErrorCode = 'unsupported_template_value' | 'missing_stock_valuation';

/** Typed failure for input Odoo could not have produced either. */
export class NgTemplateError extends Error {
  readonly code: NgTemplateErrorCode;

  constructor(code: NgTemplateErrorCode, message: string) {
    super(message);
    this.name = 'NgTemplateError';
    this.code = code;
  }
}

/** Python's str() for the primitive values a template dict carries. */
function pythonStr(value: unknown): string {
  if (value === null) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  throw new NgTemplateError(
    'unsupported_template_value',
    `unsupported_template_value: ${typeof value}`,
  );
}

/**
 * _get_ng_template_data (template_ng.py:50-58): the generic template data with
 * every value prefixed by l10n_ng_, dropping `name` and `country` so the NG
 * default values apply. The generic template only defines those two fields
 * (template_generic_coa.py:9-23), so the real result is empty.
 */
export function ngTemplateData(
  genericTemplateData: NgTemplateValues,
): Readonly<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(genericTemplateData)) {
    if (key === 'name' || key === 'country') continue;
    result[key] = `l10n_ng_${pythonStr(value)}`;
  }
  return result;
}

/**
 * _get_ng_account_account (template_ng.py:10-48): prefix every generic-COA
 * account xmlid, point the stock-valuation account at the NG stock accounts,
 * and add the four withholding accounts.
 *
 * Odoo updates the parsed generic dict in place; this returns a fresh mapping
 * and never mutates the input, which is not observable in the loaded data.
 */
export function ngAccountAccount(
  genericAccountData: NgAccountTemplateData,
): Readonly<Record<string, Record<string, unknown>>> {
  const result: Record<string, Record<string, unknown>> = {};
  for (const [xmlid, values] of Object.entries(genericAccountData)) {
    result[`l10n_ng_${xmlid}`] = { ...values };
  }
  const stockValuation = result['l10n_ng_stock_valuation'];
  if (!stockValuation) {
    throw new NgTemplateError(
      'missing_stock_valuation',
      'missing_stock_valuation: generic COA has no stock_valuation account',
    );
  }
  Object.assign(stockValuation, NG_STOCK_VALUATION_ACCOUNT_LINKS);
  for (const account of NG_WITHHOLDING_ACCOUNTS) {
    result[account.xmlid] = {
      name: account.name,
      code: account.code,
      account_type: account.accountType,
      reconcile: account.reconcile,
      ...(account.nonTrade ? { non_trade: true } : {}),
    };
  }
  return result;
}

/**
 * _get_ng_res_company (template_ng.py:60-71): the generic company values with
 * the fiscal country set to Nigeria and the stock valuation account pointed at
 * the NG one, then every field whose name contains `account_id` prefixed by
 * l10n_ng_.
 *
 * Odoo keys the result by self.env.company.id; the caller already knows the
 * company being loaded, so only its field mapping is returned.
 */
export function ngResCompany(
  genericCompanyData: NgTemplateValues,
): Readonly<Record<string, unknown>> {
  const result: Record<string, unknown> = { ...genericCompanyData };
  result['account_fiscal_country_id'] = NG_FISCAL_COUNTRY_XMLID;
  result['account_stock_valuation_id'] = 'l10n_ng_stock_valuation';
  for (const [field, value] of Object.entries(result)) {
    if (field.includes('account_id')) result[field] = `l10n_ng_${pythonStr(value)}`;
  }
  return result;
}
