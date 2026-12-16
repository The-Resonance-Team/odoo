// Pure ports of the Odoo 20 sale_stock extensions of product.template.
// Source: odoo-old/addons/sale_stock/models/product_template.py
// (pinned 67611077d3ee). These are the extensions only: the caller runs the
// sale super() compute first and passes its result.

/**
 * _compute_reinvoice_policy (product_template.py:11-13): a storable product is
 * never reinvoiced, whatever sale's compute decided.
 */
export function computeReinvoicePolicy(isStorable: boolean, currentPolicy: string): string {
  return isStorable ? 'no' : currentPolicy;
}

/**
 * _compute_service_type (product_template.py:16-18): a storable product always
 * uses the manual service type.
 */
export function computeServiceType(isStorable: boolean, currentType: string): string {
  return isStorable ? 'manual' : currentType;
}
