// Pure Thailand chart template defaults.
//
// Source: odoo-old/addons/l10n_th/models/template_th.py (Odoo 20 @
// 67611077d3ee): _get_th_template_data :11-14, _get_th_res_company :16-49,
// _get_th_ir_sequence :51-68. The chart template's ORM loading
// (chart_template.py) stays in the caller; these are the values it writes.
import { TH_ACCOUNTS, TH_TAXES } from './bundle';

/** _get_th_template_data :11-14: account codes are padded to six digits. */
export const TH_CODE_DIGITS = '6';

/** Where a template value comes from. */
export type ThDefaultValue =
  | { readonly kind: 'account'; readonly xmlid: string }
  | { readonly kind: 'tax'; readonly xmlid: string }
  | { readonly kind: 'country'; readonly xmlid: string }
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'boolean'; readonly value: boolean };

export interface ThCompanyDefault {
  readonly field: string;
  readonly value: ThDefaultValue;
}

/**
 * _get_th_res_company :16-49, in source order. `base.th` is a res.country
 * xmlid; account and tax entries are template xmlids of the TH chart.
 * `tax_exigibility` is the boolean res.company field (company.py:238), written
 * last by Odoo's delayed second pass.
 */
export const TH_COMPANY_DEFAULTS: readonly ThCompanyDefault[] = [
  { field: 'account_fiscal_country_id', value: { kind: 'country', xmlid: 'base.th' } },
  { field: 'bank_account_code_prefix', value: { kind: 'literal', value: '11120' } },
  { field: 'cash_account_code_prefix', value: { kind: 'literal', value: '11110' } },
  {
    field: 'transfer_account_code_prefix',
    value: { kind: 'literal', value: 'l10n_th_account_11120' },
  },
  {
    field: 'account_default_pos_receivable_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_112101' },
  },
  {
    field: 'income_currency_exchange_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_421300' },
  },
  {
    field: 'expense_currency_exchange_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_621200' },
  },
  {
    field: 'account_journal_suspense_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_111201' },
  },
  {
    field: 'account_journal_early_pay_discount_loss_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_411400' },
  },
  {
    field: 'account_journal_early_pay_discount_gain_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_421500' },
  },
  { field: 'account_sale_tax_id', value: { kind: 'tax', xmlid: 'tax_output_vat' } },
  { field: 'account_purchase_tax_id', value: { kind: 'tax', xmlid: 'tax_input_vat' } },
  {
    field: 'default_cash_difference_income_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_421600' },
  },
  {
    field: 'default_cash_difference_expense_account_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_622200' },
  },
  { field: 'transfer_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_111202' } },
  { field: 'downpayment_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_212400' } },
  { field: 'expense_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_511100' } },
  { field: 'income_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_411100' } },
  { field: 'receivable_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_112100' } },
  { field: 'payable_account_id', value: { kind: 'account', xmlid: 'l10n_th_account_212100' } },
  {
    field: 'account_stock_valuation_id',
    value: { kind: 'account', xmlid: 'l10n_th_account_113100' },
  },
  { field: 'tax_exigibility', value: { kind: 'boolean', value: true } },
];

export interface ThSequenceDefault {
  readonly xmlid: string;
  readonly name: string;
  readonly code: string;
  readonly prefix: string;
  readonly padding: number;
  readonly useDateRange: boolean;
  /** Odoo's ir.sequence implementation; no_gap reserves each number. */
  readonly implementation: 'no_gap';
}

/** _get_th_ir_sequence :51-68: the two tax invoice sequences of the chart. */
export const TH_SEQUENCES: readonly ThSequenceDefault[] = [
  {
    xmlid: 'seq_l10n_th_tax_invoice_number',
    name: 'Tax Invoice Number',
    code: 'l10n_th.tax.invoice.tax_invoice_number',
    prefix: 'TINV/%(year)s/',
    padding: 5,
    useDateRange: true,
    implementation: 'no_gap',
  },
  {
    xmlid: 'seq_l10n_th_receipt_tax_invoice_number',
    name: 'Receipt / Tax Invoice Number',
    code: 'l10n_th.tax.invoice.receipt_tax_invoice_number',
    prefix: 'RCT/%(year)s/',
    padding: 5,
    useDateRange: true,
    implementation: 'no_gap',
  },
];

export interface ThDefaultRefs {
  /** res.country id by country code (the template uses `base.th`). */
  readonly countryIdByCode: ReadonlyMap<string, unknown>;
  readonly accountIdByXmlid: ReadonlyMap<string, unknown>;
  readonly taxIdByXmlid: ReadonlyMap<string, unknown>;
}

export interface ThResolvedDefaults {
  /** Field values in source order; unresolved fields are absent (deref drops them). */
  readonly values: Readonly<Record<string, unknown>>;
  /** `field:model:xmlid` for every reference the caller could not resolve. */
  readonly unresolved: readonly string[];
}

/**
 * Resolve TH_COMPANY_DEFAULTS against the rows the caller loaded. A missing
 * reference is Odoo's deref_values warning branch (chart_template.py:628-640):
 * the field is dropped, never set to null.
 */
export function resolveThCompanyDefaults(refs: ThDefaultRefs): ThResolvedDefaults {
  const values: Record<string, unknown> = {};
  const unresolved: string[] = [];
  for (const { field, value } of TH_COMPANY_DEFAULTS) {
    if (value.kind === 'literal' || value.kind === 'boolean') {
      values[field] = value.value;
      continue;
    }
    const model = value.kind === 'country' ? 'res.country' : `account.${value.kind}`;
    const id =
      value.kind === 'country'
        ? refs.countryIdByCode.get(value.xmlid.split('.').pop()?.toUpperCase() ?? '')
        : value.kind === 'account'
          ? refs.accountIdByXmlid.get(value.xmlid)
          : refs.taxIdByXmlid.get(value.xmlid);
    if (id === undefined) {
      unresolved.push(`${field}:${model}:${value.xmlid}`);
    } else {
      values[field] = id;
    }
  }
  return { values, unresolved };
}

/**
 * The accounts the TH taxes reference, unique in first-reference order:
 * repartition-line accounts, then the cash-basis transition accounts. This is
 * the closure a chart loader must create before the taxes.
 */
export function thTaxAccountClosure(): readonly string[] {
  const seen = new Set<string>();
  const closure: string[] = [];
  const add = (xmlid: string | null): void => {
    if (xmlid !== null && !seen.has(xmlid)) {
      seen.add(xmlid);
      closure.push(xmlid);
    }
  };
  for (const tax of TH_TAXES) {
    for (const line of tax.repartitionLines) add(line.accountXmlid);
    add(tax.cashBasisTransitionAccountXmlid);
  }
  return closure;
}

/** The template accounts that exist for a closure xmlid; a missing one is a generator defect. */
export function thMissingClosureAccounts(): readonly string[] {
  const known = new Set(TH_ACCOUNTS.map((account) => account.xmlid));
  return thTaxAccountClosure().filter((xmlid) => !known.has(xmlid));
}
