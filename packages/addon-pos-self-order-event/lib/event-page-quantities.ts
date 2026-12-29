// Pure ports of the event page quantity and slot state updates.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   changeQuantity        :168-192
//   selectSlot            :302-311
//   fetchSlotAvaiblity    :313-333
//   updateTicketDetail    :335-344
//   updateGlobalAnswer    :346-348
// The rpc and the reactive state object stay with the caller.

import { limitMessage, type IncreaseDecision } from './event-page-seats';
import type { SlotTicketAvailabilities, TicketDetails, TicketQuantities } from './types';

export interface ChangeTicketQuantityInput {
  readonly ticket: { readonly id: number; readonly price: number };
  /** All event tickets, for the total price. */
  readonly tickets: readonly { readonly id: number; readonly price: number }[];
  readonly ticketQuantities: TicketQuantities;
  readonly increase: boolean;
  /** `canIncreaseTicket(ticket, event, newQty)` bound by the caller. */
  readonly canIncrease: (newQty: number) => IncreaseDecision;
}

export interface TicketQuantityChange {
  readonly ticketQuantities: TicketQuantities;
  readonly totalPrice: number;
  /** The warning to show, or null when the quantity changed. */
  readonly limitMessage: string | null;
}

function computeTotalPrice(
  tickets: readonly { readonly id: number; readonly price: number }[],
  quantities: TicketQuantities,
): number {
  return tickets.reduce(
    (sum, ticket) => sum + (ticket.price || 0) * (quantities[ticket.id] || 0),
    0,
  );
}

/**
 * `changeQuantity` (:168-192): clamp at zero, ask before increasing, delete a
 * zero quantity and recompute the total. A refused increase keeps the state and
 * returns the limit warning.
 */
export function changeTicketQuantity(input: ChangeTicketQuantityInput): TicketQuantityChange {
  const current = input.ticketQuantities[input.ticket.id] || 0;
  const newQty = Math.max(0, current + (input.increase ? 1 : -1));

  if (input.increase) {
    const decision = input.canIncrease(newQty);
    if (!decision.allowed) {
      return {
        ticketQuantities: input.ticketQuantities,
        totalPrice: computeTotalPrice(input.tickets, input.ticketQuantities),
        limitMessage: limitMessage(decision.limit, decision.limitType ?? 'ticket'),
      };
    }
  }

  const ticketQuantities = { ...input.ticketQuantities };
  if (newQty) {
    ticketQuantities[input.ticket.id] = newQty;
  } else {
    delete ticketQuantities[input.ticket.id];
  }
  return {
    ticketQuantities,
    totalPrice: computeTotalPrice(input.tickets, ticketQuantities),
    limitMessage: null,
  };
}

export interface SelectSlotInput {
  readonly slot: { readonly id: number; readonly seatsAvailable: number };
  readonly eventSeatsLimited: boolean;
  readonly ticketQuantities: TicketQuantities;
}

export interface SelectSlotPlan {
  readonly selectedSlot: number | null;
  readonly ticketQuantities: TicketQuantities;
  /** Odoo resets the availability map when the slot is not selectable. */
  readonly clearSlotTicketAvailabilities: boolean;
  /** Odoo calls fetchSlotAvaiblity for a selectable slot. */
  readonly fetchSlotAvailability: boolean;
}

/** `selectSlot` (:302-311). */
export function selectSlot(input: SelectSlotInput): SelectSlotPlan {
  if (input.slot.seatsAvailable <= 0 && input.eventSeatsLimited) {
    return {
      selectedSlot: null,
      ticketQuantities: input.ticketQuantities,
      clearSlotTicketAvailabilities: true,
      fetchSlotAvailability: false,
    };
  }
  return {
    selectedSlot: input.slot.id,
    ticketQuantities: {},
    clearSlotTicketAvailabilities: false,
    fetchSlotAvailability: true,
  };
}

/** The `[slotId, ticketId]` pairs built at :314. */
export function buildSlotTicketPairs(
  ticketIds: readonly number[],
  slotId: number,
): (readonly [number, number])[] {
  return ticketIds.map((ticketId) => [slotId, ticketId] as const);
}

/**
 * The reduce at :321-331: `null` availability is `'unlimited'`, any other falsy
 * value is 0, and the map is ticket id to slot id to availability.
 */
export function reduceSlotTicketAvailabilities(
  slotTickets: readonly (readonly [number, number])[],
  availabilities: readonly (number | null)[],
): SlotTicketAvailabilities {
  const byTicket: Record<number, Record<number, number | 'unlimited'>> = {};
  availabilities.forEach((availability, idx) => {
    const [slotId, ticketId] = slotTickets[idx];
    if (!byTicket[ticketId]) {
      byTicket[ticketId] = {};
    }
    byTicket[ticketId][slotId] = availability === null ? 'unlimited' : availability || 0;
  });
  return byTicket;
}

/** `updateTicketDetail` (:335-344). */
export function updateTicketDetail(
  details: TicketDetails,
  ticketId: number,
  index: number,
  questionId: number,
  title: string,
  value: string,
): TicketDetails {
  const key = `${ticketId}_${index}`;
  return {
    ...details,
    [key]: {
      ...(details[key] || {}),
      [questionId]: { title, value },
    },
  };
}

/** `updateGlobalAnswer` (:346-348). */
export function updateGlobalAnswer(
  answers: Readonly<Record<number, string>>,
  questionId: number,
  value: string,
): Record<number, string> {
  return { ...answers, [questionId]: value };
}
