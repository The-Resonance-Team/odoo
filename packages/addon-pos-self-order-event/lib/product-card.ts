// Pure ports of the pos_self_order_event product card patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/components/
//   product_card/product_card.js (pinned 67611077d3ee):
//   ticketAvailabilityText :6-28
//   selectProduct          :30-36
// Translation (_t) and the router/cart services stay with the caller.

import type { EventSummary } from './types';

/**
 * `ticketAvailabilityText` (:6-28), in English like the Odoo source:
 * slot count first, then unlimited seats, then the seat sum capped by the
 * event limit when seats are limited, then sold out. Translations are the
 * caller's.
 */
export function ticketAvailabilityText(event: EventSummary): string {
  const noOfSlots = event.slotIds.length;
  if (noOfSlots) {
    return `${noOfSlots} slots available`;
  }

  const tickets = event.tickets;
  if (!event.seatsLimited && tickets.some((ticket) => !ticket.seatsMax && !ticket.seatsAvailable)) {
    return 'Unlimited Seats';
  }

  const sum = tickets.reduce((acc, ticket) => acc + (ticket.seatsAvailable || 0), 0);
  const seats = event.seatsLimited ? Math.min(event.seatsAvailable || 0, sum || 0) : sum || 0;

  if (seats > 0) {
    return `${seats} seats available`;
  }
  return 'Sold out';
}

export type ProductSelectionPlan =
  | { readonly action: 'add-to-cart' }
  | {
      readonly action: 'navigate';
      readonly route: 'event_page';
      readonly params: { readonly id: number };
    };

/**
 * `selectProduct` (:30-36): an event product navigates to the event page,
 * every other product is added to the cart by the super implementation.
 */
export function planProductSelection(product: {
  readonly eventId?: number | null;
}): ProductSelectionPlan {
  if (!product.eventId) {
    return { action: 'add-to-cart' };
  }
  return { action: 'navigate', route: 'event_page', params: { id: product.eventId } };
}
