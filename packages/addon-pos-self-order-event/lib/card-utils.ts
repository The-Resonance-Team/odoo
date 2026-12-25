// Pure port of the pos_self_order_event card utils.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/services/
//   card_utils.js (pinned 67611077d3ee): getEventOrderLineValues :3-28.
// getOrderLineValues and the self-order store stay with the caller.

export interface EventCustomValues {
  /** `customValues.event_price`. */
  readonly eventPrice?: number | null;
  /** `customValues.event_ticket_id`. */
  readonly eventTicketId?: number | null;
}

export type EventOrderLineValues<T extends Record<string, unknown>> = T & {
  readonly event_ticket_id?: number;
  readonly price_unit?: number;
};

/**
 * `getEventOrderLineValues` (:3-28): when a ticket id is set and the price is
 * a number (zero included), the line takes the ticket id and the ticket price.
 */
export function applyEventOrderLineValues<T extends Record<string, unknown>>(
  values: T,
  customValues: EventCustomValues,
): EventOrderLineValues<T> {
  const { eventPrice, eventTicketId } = customValues;
  if (eventTicketId && (eventPrice || eventPrice === 0)) {
    return { ...values, event_ticket_id: eventTicketId, price_unit: eventPrice };
  }
  return values;
}
