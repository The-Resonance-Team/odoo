// Pure ports of event_sale's sale.order extensions.
// Source: odoo-old/addons/event_sale/models/sale_order.py (pinned
// 67611077d3ee):
//   write                      :13-21
//   action_confirm             :23-39
//   action_view_attendee_list  :41-44
//   _compute_attendee_count    :46-56
//   _get_product_catalog_domain :58-59
// The ORM writes, searches and the window action lookup stay in the caller.

import type { Domain } from '@odoo/addon-event/registration';

export interface EventOrderLine {
  readonly name: string;
  readonly serviceTracking: string | null;
  readonly eventId: bigint | null;
}

/**
 * `action_confirm` (:23-39): the confirmation error when an event line has no
 * event, listing each line by name. Null when every event line is configured.
 */
export function checkEventLinesConfigured(lines: readonly EventOrderLine[]): string | null {
  const missing = lines.filter((line) => line.serviceTracking === 'event' && !line.eventId);
  if (missing.length === 0) return null;
  const descriptions = missing.map((line) => `\n- ${line.name}`).join('');
  return `Please make sure all your event related lines are configured before confirming this order:${descriptions}`;
}

/**
 * `write` (:13-21): the partner id to propagate to the order's registrations,
 * when a partner is written and any line is an event line. Null means no
 * propagation; the search and write are the caller's.
 */
export function getPartnerIdToSync(
  lines: readonly { readonly serviceTracking: string | null }[],
  partnerId: bigint | null,
): bigint | null {
  if (partnerId === null) return null;
  return lines.some((line) => line.serviceTracking === 'event') ? partnerId : null;
}

export interface AttendeeCountRow {
  readonly saleOrderId: bigint;
  /** The `__count` of non-cancelled registrations grouped by sale order. */
  readonly count: number;
}

/** `_compute_attendee_count` (:46-56): the grouped counts, zero when none. */
export function computeAttendeeCount(
  saleOrderIds: readonly bigint[],
  rows: readonly AttendeeCountRow[],
): Map<bigint, number> {
  const counts = new Map(rows.map((row) => [row.saleOrderId, row.count]));
  return new Map(saleOrderIds.map((id) => [id, counts.get(id) ?? 0]));
}

/** `action_view_attendee_list` (:41-44): the registrations of these orders. */
export function buildAttendeeListDomain(saleOrderIds: readonly bigint[]): Domain {
  return [['sale_order_id', 'in', saleOrderIds]];
}

/**
 * `_get_product_catalog_domain` (:58-59): the sale domain ANDed with
 * `service_tracking != 'event'`, so event products are not sold from the
 * catalog. A plain domain list is implicitly ANDed left to right.
 */
export function getProductCatalogDomain(baseDomain: Domain): Domain {
  return [...baseDomain, ['service_tracking', '!=', 'event']];
}
