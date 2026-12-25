// Pure port of the pos_self_order_event confirmation page patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   confirmation_page/confirmation_page.js (pinned 67611077d3ee):
//   hasEventTicket :5-10.

export interface ConfirmationOrderLine {
  /** `line.event_ticket_id`. */
  readonly eventTicketId: number | null;
}

export interface ConfirmationOrder {
  readonly lines?: readonly ConfirmationOrderLine[];
}

/** `hasEventTicket` (:5-10): no order is false, otherwise any line with a ticket. */
export function hasEventTicket(order: ConfirmationOrder | null | undefined): boolean {
  if (!order) {
    return false;
  }
  return Boolean(order.lines?.some((line) => line.eventTicketId));
}
