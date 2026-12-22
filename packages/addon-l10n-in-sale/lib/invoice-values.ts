// The reseller propagation of the two invoice-value builders:
// l10n_in_sale/models/sale_order.py:75-79 (_prepare_invoice) and
// l10n_in_sale/wizard/sale_make_invoice_advance.py:10-14 (_prepare_invoice_values).

/** The reseller key these helpers add to the invoice values. */
export interface SaleResellerInvoiceValues {
  /**
   * `l10n_in_reseller_partner_id`. Odoo writes the recordset id, False when
   * empty; null stands for that False here.
   */
  l10n_in_reseller_partner_id?: number | null;
}

/**
 * `_prepare_invoice` (sale_order.py:75-79): for an Indian order the invoice
 * gets the order's reseller, including Odoo's False when it is empty. Returns
 * only the added values; the caller merges them over the standard ones.
 */
export function prepareSaleInvoiceValues(
  countryCode: string | null,
  resellerPartnerId: number | null,
): SaleResellerInvoiceValues {
  if (countryCode !== 'IN') return {};
  return { l10n_in_reseller_partner_id: resellerPartnerId };
}

/**
 * `_prepare_invoice_values` (wizard/sale_make_invoice_advance.py:10-14): the
 * advance-payment invoice gets the order's reseller only when it is set.
 *
 * Odoo 20's sale wizard no longer defines `_prepare_invoice_values` (it calls
 * `_prepare_down_payment_invoice_values`, sale/wizard/sale_make_invoice_advance.py:207-215),
 * so this override is latent in Odoo 20; the helper reproduces its body.
 */
export function prepareAdvanceInvoiceValues(
  resellerPartnerId: number | null,
): SaleResellerInvoiceValues {
  if (resellerPartnerId === null) return {};
  return { l10n_in_reseller_partner_id: resellerPartnerId };
}
