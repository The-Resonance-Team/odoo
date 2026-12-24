// Pure port of the website_event_booth_sale product template extension.
// Source: odoo-old/addons/website_event_booth_sale/models/product_template.py
// (pinned 67611077d3ee):
//   _get_product_types_allow_zero_price :11-12
// The ORM model and its api.model decorator stay in the caller.

/**
 * `_get_product_types_allow_zero_price` (:11-12): the parent addons decide
 * which product types may be sold at zero price; this addon appends
 * `event_booth` so a free booth still goes through the cart.
 *
 * Odoo appends unconditionally, duplicate included, and never mutates the
 * parent list; the port returns a new array with the same contents.
 */
export function getProductTypesAllowZeroPrice(baseTypes: readonly string[]): string[] {
  return [...baseTypes, 'event_booth'];
}
