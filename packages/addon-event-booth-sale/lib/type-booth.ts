// Pure port of event_booth_sale's event.type.booth extension.
// Source: odoo-old/addons/event_booth_sale/models/event_type_booth.py (pinned
// 67611077d3ee):
//   _get_event_booth_fields_whitelist :13-17
// product_id, price and currency_id are related fields over the booth
// category; their storage is in the database schema.

/**
 * `_get_event_booth_fields_whitelist` (event_type_booth.py:13-17): the event
 * booth fields copied from a type line include the category product and price.
 */
export function getEventBoothSaleFieldsWhitelist(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'product_id', 'price'];
}
