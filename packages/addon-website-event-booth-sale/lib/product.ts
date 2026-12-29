// Pure port of website_event_booth_sale's product.template extension.
// Source: odoo-old/addons/website_event_booth_sale/models/product_template.py
//   product.template._get_product_types_allow_zero_price :8-11

/**
 * `_get_product_types_allow_zero_price` (product_template.py:8-11): the super
 * types plus `event_booth`, always appended like Odoo's list concatenation.
 */
export function getProductTypesAllowZeroPrice(superTypes: readonly string[]): string[] {
  return [...superTypes, 'event_booth'];
}
