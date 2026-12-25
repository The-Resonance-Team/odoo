// Pure ports of the pos_self_order_event order history patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   order_history_page/order_history_page.js (pinned 67611077d3ee):
//   downloadOrderTickets :14-34.
// The rpc, browser open and notification stay with the caller.

export interface EventTicketsInfo {
  /** `event_id` returned by the endpoint. */
  readonly eventId: number;
  /** `registration_ids` returned by the endpoint. */
  readonly registrationIds: readonly number[];
  /** `tickets_hash` returned by the endpoint. */
  readonly ticketsHash: string;
}

/** The `/event/<id>/my_tickets` URL built at :24-26. */
export function buildMyTicketsUrl(info: EventTicketsInfo): string {
  return `/event/${info.eventId}/my_tickets?registration_ids=${JSON.stringify(
    info.registrationIds,
  )}&tickets_hash=${info.ticketsHash}`;
}

export interface RegistrationsDataLine {
  readonly accessToken: string;
  readonly orderId: number;
  readonly eventTicketId: number | null;
  readonly orderAccessToken: string;
}

/** The rpc payload built at :16-21. */
export function buildRegistrationsDataRequest(
  line: RegistrationsDataLine,
): Record<string, unknown> {
  return {
    access_token: line.accessToken,
    order_id: line.orderId,
    event_ticket_id: line.eventTicketId,
    order_access_token: line.orderAccessToken,
  };
}
