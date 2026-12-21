// Pure port of the website_event_sale cart quantity restriction.
// Source: odoo-old/addons/website_event_sale/models/sale_order.py
//   sale.order._verify_updated_quantity  :19-75

import { getSeatsAvailability } from '@odoo/addon-event';

import { EventSaleUserError } from './errors';

/** The event part of an existing cart line. */
export interface QuantityOrderLine {
  readonly productUomQty: number;
  readonly eventTicketId: number | null;
}

/** `event.event` seats, needed to resolve a slot availability. */
export interface QuantityEvent {
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
}

/** `event.event.ticket`. */
export interface QuantityTicket {
  readonly name: string;
  readonly eventName: string;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
}

/** `event.slot`. */
export interface QuantitySlot {
  readonly name: string;
  readonly seatsAvailable: number;
}

export interface VerifyUpdatedQuantityInput {
  /** The line being updated; null when the cart creates a new one. */
  readonly orderLine: QuantityOrderLine | null;
  /** `new_qty` returned by the super implementation. */
  readonly newQuantity: number;
  /** The warning returned by the super implementation. */
  readonly warning: string;
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
  /** `event.event.ticket.browse(event_ticket_id).exists()`; null when missing. */
  readonly ticket: QuantityTicket | null;
  /** `event.slot.browse(event_slot_id).exists()`; null when missing. */
  readonly slot: QuantitySlot | null;
  /** `ticket.event_id`, read only to resolve the seats of a slot. */
  readonly event: QuantityEvent;
  /** Event-wide registrations of the slot/ticket pair; 0 for a new pair. */
  readonly registered?: number;
}

export interface VerifyUpdatedQuantityResult {
  readonly quantity: number;
  readonly warning: string;
}

export const MANUAL_QUANTITY_WARNING =
  'You cannot raise manually the event ticket quantity in your cart';

/**
 * `_verify_updated_quantity` (sale_order.py:19-75): with no ticket, a ticket
 * line cannot be raised manually but can be lowered; with a ticket, the new
 * quantity is clamped to the remaining seats and a warning replaces the super
 * one. A missing ticket or slot raises Odoo's `UserError`.
 *
 * The seats of a slot are `event._get_seats_availability([(slot, ticket)])`,
 * reused from addon-event; without a slot they are `ticket.seats_available`.
 */
export function verifyUpdatedQuantity(
  input: VerifyUpdatedQuantityInput,
): VerifyUpdatedQuantityResult {
  const existingLineQuantity = input.orderLine?.productUomQty ?? 0;

  if (!input.eventTicketId) {
    if (!input.orderLine?.eventTicketId || input.newQuantity < existingLineQuantity) {
      return { quantity: input.newQuantity, warning: input.warning };
    }
    return { quantity: existingLineQuantity, warning: MANUAL_QUANTITY_WARNING };
  }

  if (!input.ticket) {
    throw new EventSaleUserError("The provided ticket doesn't exist");
  }
  if (input.eventSlotId && !input.slot) {
    throw new EventSaleUserError("The provided ticket slot doesn't exist");
  }

  const ticketSeatsAvailable = input.slot
    ? getSeatsAvailability({
        seatsLimited: input.event.seatsLimited,
        seatsMax: input.event.seatsMax,
        seatsAvailable: input.event.seatsAvailable,
        combinations: [
          {
            slot: { seatsAvailable: input.slot.seatsAvailable },
            ticket: {
              seatsMax: input.ticket.seatsMax,
              seatsAvailable: input.ticket.seatsAvailable,
            },
            registered: input.registered ?? 0,
          },
        ],
      })[0]
    : input.ticket.seatsAvailable;

  const quantityAdded = input.newQuantity - existingLineQuantity;
  if (input.ticket.seatsLimited && ticketSeatsAvailable !== null && ticketSeatsAvailable <= 0) {
    return {
      quantity: existingLineQuantity,
      warning: `Sorry, The ${input.ticket.name} tickets for the ${input.ticket.eventName} event are sold out.`,
    };
  }
  if (
    input.ticket.seatsLimited &&
    ticketSeatsAvailable !== null &&
    quantityAdded > ticketSeatsAvailable
  ) {
    const slotSuffix = input.slot ? ` on ${input.slot.name}` : '';
    return {
      quantity: existingLineQuantity + ticketSeatsAvailable,
      warning: `Sorry, only ${Math.trunc(ticketSeatsAvailable)} seats are still available for the ${input.ticket.name} ticket for the ${input.ticket.eventName} event${slotSuffix}.`,
    };
  }
  return { quantity: input.newQuantity, warning: '' };
}
