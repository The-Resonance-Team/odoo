// Pure port of the website_event_booth_sale sale order line extension.
// Source: odoo-old/addons/website_event_booth_sale/models/sale_order_line.py
// (pinned 67611077d3ee):
//   _compute_name_short :10-14
// The ORM compute, its @api.depends trigger and the recordset arithmetic
// stay in the caller.

/**
 * `_compute_name_short` (:10-14): a line with pending booths is named after
 * their event, every other line keeps the parent compute.
 *
 * Odoo reads `event_booth_pending_ids.event_id.name`, a singleton field
 * access: a line with several pending booths would raise `ensure_one` (see
 * the multi-booth gap in the ledger). The port takes that one event name:
 * undefined means no pending booth, and an empty string is kept (Odoo
 * assigns the field value, it does not fall back on falsiness).
 */
export function computeBoothLineNameShort(
  pendingBoothEventName: string | undefined,
  parentNameShort: string,
): string {
  return pendingBoothEventName ?? parentNameShort;
}
