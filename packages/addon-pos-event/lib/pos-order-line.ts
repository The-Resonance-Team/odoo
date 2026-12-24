// Pure ports of pos_event pos_order_line and pos_order model patches.
// Source: odoo-old/addons/pos_event/static/src/app/models/pos_order_line.js
// and pos_order.js (pinned 67611077d3ee). Model writes and super calls stay
// in the caller.

export interface EventTicketRef {
  readonly id: number;
}

/** `canBeMergedWith`: equal event ticket refs (both empty counts equal) and super allows. */
export function canMergeEventOrderLines(
  ticketA: EventTicketRef | null | undefined,
  ticketB: EventTicketRef | null | undefined,
  baseCanMerge: boolean,
): boolean {
  return ticketA?.id === ticketB?.id && baseCanMerge;
}

export type OrderLineQuantityPlan =
  | { readonly kind: 'error'; readonly title: string; readonly body: string }
  | { readonly kind: 'proceed'; readonly deleteRegistrations: boolean };

/**
 * `setQuantity` (:13-26): a non-empty quantity on an event-ticket line is
 * refused with the ticket error; an empty quantity deletes its registrations
 * then proceeds; other lines proceed directly.
 */
export function planOrderLineQuantityChange(
  eventTicketId: number | null | undefined,
  quantity: string | number,
): OrderLineQuantityPlan {
  if (eventTicketId && quantity !== '') {
    return {
      kind: 'error',
      title: 'Ticket error',
      body: 'You cannot change quantity for a line linked with an event registration',
    };
  }
  return { kind: 'proceed', deleteRegistrations: Boolean(eventTicketId) };
}

export interface OrderForRegistrations<T> {
  readonly lines: readonly { readonly eventRegistrationIds: readonly T[] }[];
}

/** `PosOrder.eventRegistrations`: flatMap of the line registrations. */
export function collectOrderEventRegistrations<T>(order: OrderForRegistrations<T>): T[] {
  return order.lines.flatMap((line) => [...line.eventRegistrationIds]);
}
