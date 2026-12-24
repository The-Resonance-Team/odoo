// account_payment_custom/controllers/portal.py
// (Odoo 20 @ 67611077d3ee), _get_common_page_view_values (:8-10).

/**
 * _get_common_page_view_values (:8-10): inject is_invoice=True before
 * delegating to account_payment. The Python call would raise TypeError when
 * `values` already holds is_invoice because of the duplicate keyword; this
 * merge overwrites it instead.
 */
export function withInvoiceFlag<T extends Record<string, unknown>>(
  values: T,
): T & { readonly is_invoice: true } {
  return { ...values, is_invoice: true };
}
