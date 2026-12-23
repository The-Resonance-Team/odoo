// Pure document values for PoS consolidated MyInvois invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// Recordsets, searches and currency records are reduced to plain ids and
// numbers; the XML node assembly stays in the caller.

import { GENERAL_PUBLIC_TIN } from '@odoo/addon-l10n-my-edi';

/**
 * The General Public search domain of `_add_consolidated_invoice_config_vals`
 * (account_edi_xml_ubl_my.py:84-93): a partner of the company (or shared)
 * whose VAT or Malaysian TIN is the General Public TIN, limit 1.
 */
export function generalPublicCustomerDomain(companyId: number): readonly unknown[] {
  return [
    ['company_id', 'in', [companyId, false]],
    '|',
    ['vat', '=', GENERAL_PUBLIC_TIN],
    ['l10n_my_edi_malaysian_tin', '=', GENERAL_PUBLIC_TIN],
  ];
}

export interface ConsolidatedInvoiceConfigInput {
  readonly documentName: string;
  readonly supplierId: number;
  readonly customerId: number;
  readonly companyId: number;
  readonly currencyId: number;
  readonly companyCurrencyId: number;
  readonly exportCustomFormReference?: string | null;
}

export interface ConsolidatedInvoiceConfigValues {
  readonly documentType: 'invoice';
  readonly documentTypeCode: '01';
  readonly documentName: string;
  readonly supplierId: number;
  /** The General Public partner found by `generalPublicCustomerDomain`. */
  readonly customerId: number;
  readonly partnerShipping: null;
  readonly companyId: number;
  readonly currencyId: number;
  readonly companyCurrencyId: number;
  readonly useCompanyCurrency: false;
  readonly fixedTaxesAsAllowanceCharges: true;
  readonly exportCustomFormReference: string | null;
}

/**
 * `_add_consolidated_invoice_config_vals` (account_edi_xml_ubl_my.py:80-111):
 * an '01' invoice from the company to the General Public, in the document's
 * currency, with fixed taxes reported as allowance charges and no shipping
 * partner.
 */
export function consolidatedInvoiceConfigValues(
  input: ConsolidatedInvoiceConfigInput,
): ConsolidatedInvoiceConfigValues {
  return {
    documentType: 'invoice',
    documentTypeCode: '01',
    documentName: input.documentName,
    supplierId: input.supplierId,
    customerId: input.customerId,
    partnerShipping: null,
    companyId: input.companyId,
    currencyId: input.currencyId,
    companyCurrencyId: input.companyCurrencyId,
    useCompanyCurrency: false,
    fixedTaxesAsAllowanceCharges: true,
    exportCustomFormReference: input.exportCustomFormReference ?? null,
  };
}

export interface PosPaidOrder {
  readonly amountPaid: number;
  /** `order.currency_rate`: company currency per order currency. */
  readonly currencyRate: number;
}

export interface PaidAmounts {
  readonly totalPaidAmount: number;
  readonly totalPaidAmountCurrency: number;
}

/**
 * `_add_myinvois_document_monetary_total_vals` (account_edi_xml_ubl_my.py:14-23)
 * and `_add_consolidated_invoice_monetary_total_vals` (:193-200): the paid
 * amount converted to company currency through the order rate, and the raw
 * paid amount in the order currency.
 */
export function posPaidAmounts(orders: readonly PosPaidOrder[]): PaidAmounts {
  return {
    totalPaidAmount: orders.reduce((sum, order) => sum + order.amountPaid / order.currencyRate, 0),
    totalPaidAmountCurrency: orders.reduce((sum, order) => sum + order.amountPaid, 0),
  };
}

/**
 * `_add_consolidated_invoice_monetary_total_vals` (account_edi_xml_ubl_my.py:193-200):
 * the base totals plus the PoS paid amounts, always added (zero for no order).
 */
export function consolidatedMonetaryTotalValues<T extends object>(
  base: T,
  orders: readonly PosPaidOrder[],
): T & PaidAmounts {
  return { ...base, ...posPaidAmounts(orders) };
}

/**
 * `_add_myinvois_document_monetary_total_vals` (account_edi_xml_ubl_my.py:14-23):
 * the paid amounts are only added when the document has PoS orders; the base
 * values are returned untouched otherwise.
 */
export function posDocumentMonetaryTotalValues<T extends object>(
  base: T,
  orders: readonly PosPaidOrder[],
): T | (T & PaidAmounts) {
  return orders.length > 0 ? { ...base, ...posPaidAmounts(orders) } : base;
}
