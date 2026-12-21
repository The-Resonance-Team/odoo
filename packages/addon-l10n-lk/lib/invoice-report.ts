// Pure port of the Sri Lanka invoice-report display decisions.
// Source: odoo-old/addons/l10n_lk/models/account_move.py:85-89
// (_get_name_invoice_report) and
// odoo-old/addons/l10n_lk/views/report_invoice.xml:3-41. QWeb rendering,
// layouts and the PDF stay with the caller.

/** The LK invoice document template (report_invoice.xml:3). */
export const LK_INVOICE_REPORT = 'l10n_lk.report_invoice_document';

/**
 * _get_name_invoice_report (account_move.py:85-89): the LK template for an LK
 * fiscal country, null when the caller should keep the standard one.
 */
export function lkInvoiceReportName(fiscalCountryCode: string | null): string | null {
  return fiscalCountryCode === 'LK' ? LK_INVOICE_REPORT : null;
}

/**
 * The invoice title replacement (report_invoice.xml:4-7): "Tax Invoice" for a
 * tax invoice, null to keep the standard title.
 */
export function lkInvoiceTitle(taxInvoice: boolean): 'Tax Invoice' | null {
  return taxInvoice ? 'Tax Invoice' : null;
}

/**
 * The delivery-date label replacement (report_invoice.xml:9-12): "Supply
 * Date" for a tax invoice, null to keep "Delivery Date".
 */
export function lkSupplyDateLabel(taxInvoice: boolean): 'Supply Date' | null {
  return taxInvoice ? 'Supply Date' : null;
}

/** The Mode of Payment block (report_invoice.xml:14-19). */
export function lkShowModeOfPayment(
  taxInvoice: boolean,
  hasPreferredPaymentMethodLine: boolean,
): boolean {
  return taxInvoice && hasPreferredPaymentMethodLine;
}

export type LkAddressBody = 'invoice' | 'shipping';

export interface LkAddressLayout {
  /** information_block: which address body is shown in the information block. */
  readonly informationBlock: LkAddressBody | null;
  /** address: which address body is the main one. */
  readonly address: LkAddressBody;
  readonly customLayoutAddress: boolean;
}

/**
 * The address block t-sets (report_invoice.xml:30-40):
 * `information_block = has_shipping and (tax_company and invoice_address_body or shipping_body)`,
 * `address = has_shipping and (tax_company and shipping_body or invoice_address_body) or invoice_address_body`,
 * `custom_layout_address = tax_company and not has_shipping`.
 * Both bodies are truthy QWeb nodes, so the Python `and/or` truthiness
 * reduces to the choices below.
 */
export function lkAddressLayout(hasShipping: boolean, taxCompany: boolean): LkAddressLayout {
  if (!hasShipping) {
    return { informationBlock: null, address: 'invoice', customLayoutAddress: taxCompany };
  }
  return {
    informationBlock: taxCompany ? 'invoice' : 'shipping',
    address: taxCompany ? 'shipping' : 'invoice',
    customLayoutAddress: false,
  };
}
