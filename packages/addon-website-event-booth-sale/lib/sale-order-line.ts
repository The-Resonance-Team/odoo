// Pure port of website_event_booth_sale's sale.order.line extension.
// Source: odoo-old/addons/website_event_booth_sale/models/sale_order_line.py
//   sale.order.line._compute_name_short :11-16

export interface NameShortInput {
  /** `name_short` computed by the super implementation. */
  readonly superNameShort: string;
  /** Whether the line has pending booth ids (event_booth_pending_ids). */
  readonly hasPendingBooths: boolean;
  /** The event name of the pending booths (event_booth_pending_ids.event_id.name). */
  readonly eventName: string | null;
}

/**
 * `_compute_name_short` (sale_order_line.py:11-16): a booth line with pending
 * booths shows the event name; other lines keep the super name.
 */
export function computeNameShort(input: NameShortInput): string {
  if (input.hasPendingBooths) {
    return input.eventName ?? input.superNameShort;
  }
  return input.superNameShort;
}
