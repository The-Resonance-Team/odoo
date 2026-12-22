// The two amount comparisons this addon makes against
// res.company.l10n_es_simplified_invoice_limit (a field from l10n_es, default
// 400). They differ on the boundary and are kept separate on purpose.

/**
 * `sale.order._compute_journal_id` (l10n_es_website_sale/models/sale_order.py:12):
 * the simplified journal applies only while the total is strictly below the
 * limit (`amount_total < limit`).
 */
export function esIsBelowSimplifiedInvoiceLimit(amountTotal: number, limit: number): boolean {
  return amountTotal < limit;
}

/**
 * `res.partner._get_mandatory_billing_address_fields` (models/res_partner.py:34):
 * VAT may be omitted at or below the limit (`amount_total <= limit`), the same
 * comparison l10n_es uses to flag an invoice as simplified.
 */
export function esIsWithinSimplifiedInvoiceLimit(amountTotal: number, limit: number): boolean {
  return amountTotal <= limit;
}
