// Pure ports of event_booth_sale's sale.order extensions.
// Source: odoo-old/addons/event_booth_sale/models/sale_order.py (pinned
// 67611077d3ee):
//   _compute_event_booth_count  :13-22
//   action_confirm             :24-34
//   _get_product_catalog_domain :41-42
// action_view_booth_list (:36-39) is a window action. The ORM searches, the
// confirmation and the booth updates stay in the caller.

import type { BoothDomain } from './domain';

export interface EventBoothCountRow {
  readonly saleOrderId: bigint;
  /** The `__count` of event.booth grouped by sale order. */
  readonly count: number;
}

/**
 * `_compute_event_booth_count` (sale_order.py:13-22): the grouped booth counts
 * per sale order, zero when none.
 */
export function computeEventBoothCount(
  saleOrderIds: readonly bigint[],
  rows: readonly EventBoothCountRow[],
): Map<bigint, number> {
  const counts = new Map(rows.map((row) => [row.saleOrderId, row.count]));
  return new Map(saleOrderIds.map((id) => [id, counts.get(id) ?? 0]));
}

/** One order line, reduced to what the confirmation check reads. */
export interface EventBoothOrderLine {
  readonly name: string;
  readonly serviceTracking: string | null;
  /** event_booth_pending_ids is non-empty. */
  readonly hasPendingBooths: boolean;
}

export interface EventBoothConfirmationCheck {
  /** The ValidationError message, or null. */
  readonly error: string | null;
  /** Whether Odoo calls order_line._update_event_booths() after the check. */
  readonly updateBooths: boolean;
}

/**
 * `action_confirm` (sale_order.py:24-34): an order without event-booth lines
 * is left alone; otherwise every event-booth line needs pending booths, and
 * the missing ones are listed by name. The confirmation itself is the
 * caller's.
 */
export function checkEventBoothLinesConfigured(
  lines: readonly EventBoothOrderLine[],
): EventBoothConfirmationCheck {
  const boothLines = lines.filter((line) => line.serviceTracking === 'event_booth');
  if (boothLines.length === 0) return { error: null, updateBooths: false };

  const missing = boothLines.filter((line) => !line.hasPendingBooths);
  if (missing.length > 0) {
    const descriptions = missing.map((line) => `\n- ${line.name}`).join('');
    return {
      error: `Please make sure all your event-booth related lines are configured before confirming this order:${descriptions}`,
      updateBooths: false,
    };
  }
  return { error: null, updateBooths: true };
}

/**
 * `action_view_booth_list` domain (sale_order.py:36-39): the booths of these
 * orders. The window action lookup is the caller's.
 */
export function buildBoothListDomain(saleOrderIds: readonly bigint[]): BoothDomain {
  return [['sale_order_id', 'in', saleOrderIds]];
}

/**
 * `_get_product_catalog_domain` (sale_order.py:41-42): the sale domain ANDed
 * with `service_tracking != 'event_booth'`, so booth products are not sold
 * from the catalog.
 */
export function getProductCatalogDomain(baseDomain: BoothDomain): BoothDomain {
  return [...baseDomain, ['service_tracking', '!=', 'event_booth']];
}
