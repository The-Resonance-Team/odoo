// Pure ports of the event page seat decisions.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   slotAvailabilityText :147-155
//   seatAvailability     :157-166
//   canIncreaseTicket    :194-243
//   eventTotalSeats      :245-254
//   notifyLimit          :256-263
// Notifications are returned as English messages; the notification service
// stays with the caller.

import type {
  EventSummary,
  EventTicket,
  SlotTicketAvailabilities,
  TicketQuantities,
} from './types';

export interface SlotInfo {
  readonly id: number;
  /** `slot.seats_available`. */
  readonly seatsAvailable: number;
}

/** `slotAvailabilityText` (:147-155). */
export function slotAvailabilityText(slot: SlotInfo, eventSeatsLimited: boolean): string {
  if (slot.seatsAvailable > 0) {
    return `${slot.seatsAvailable} seats available`;
  }
  if (slot.seatsAvailable === 0 && !eventSeatsLimited) {
    return 'Unlimited Seats';
  }
  return 'No seats available';
}

export interface SeatAvailabilityInput {
  readonly event: Pick<EventSummary, 'isMultiSlots' | 'seatsLimited' | 'seatsAvailable'>;
  readonly ticket: Pick<EventTicket, 'id' | 'seatsAvailable' | 'seatsMax'>;
  readonly selectedSlot: number | null;
  readonly slotTicketAvailabilities: SlotTicketAvailabilities;
}

/** `seatAvailability` (:157-166). */
export function seatAvailability(input: SeatAvailabilityInput): boolean {
  if (input.event.isMultiSlots && input.selectedSlot) {
    const slotId = input.selectedSlot;
    return Boolean(input.slotTicketAvailabilities[input.ticket.id]?.[slotId] ?? 0);
  }
  if (input.event.seatsLimited && !input.event.seatsAvailable) {
    return false;
  }
  return Boolean(input.ticket.seatsAvailable) || input.ticket.seatsMax === 0;
}

/** `eventTotalSeats` (:245-254): unlimited when one ticket has no limits. */
export function eventTotalSeats(
  tickets: readonly Pick<EventTicket, 'seatsMax' | 'seatsAvailable'>[],
): number {
  return tickets.some((ticket) => ticket.seatsMax === 0 && ticket.seatsAvailable === 0)
    ? Number.MAX_SAFE_INTEGER
    : tickets.reduce((sum, ticket) => sum + (ticket.seatsAvailable || 0), 0);
}

export type LimitType = 'slot' | 'ticket' | 'event';

export interface IncreaseDecision {
  readonly allowed: boolean;
  /** The limit passed to notifyLimit; undefined when there is no availability. */
  readonly limit?: number;
  readonly limitType?: LimitType;
}

export interface CanIncreaseTicketInput {
  readonly ticket: Pick<EventTicket, 'id' | 'seatsMax' | 'seatsAvailable'>;
  readonly event: Pick<
    EventSummary,
    'isMultiSlots' | 'seatsLimited' | 'seatsAvailable' | 'tickets'
  >;
  readonly newQty: number;
  readonly selectedSlot: number | null;
  readonly slotTicketAvailabilities: SlotTicketAvailabilities;
  readonly ticketQuantities: TicketQuantities;
}

function totalSelectedOther(quantities: TicketQuantities, ticketId: number): number {
  return Object.entries(quantities).reduce(
    (sum, [id, qty]) => sum + (Number(id) === ticketId ? 0 : qty),
    0,
  );
}

/**
 * `canIncreaseTicket` (:194-243): with a selected slot, the slot remaining and
 * the ticket availability for that slot both cap the quantity; otherwise the
 * ticket availability and the event total cap it. `'unlimited'` availability
 * and undefined limits do not cap, exactly like the JavaScript comparisons.
 */
export function canIncreaseTicket(input: CanIncreaseTicketInput): IncreaseDecision {
  const other = totalSelectedOther(input.ticketQuantities, input.ticket.id);

  if (input.event.isMultiSlots && input.selectedSlot) {
    const slotId = input.selectedSlot;
    const slotTicketAvailable = input.slotTicketAvailabilities[input.ticket.id]?.[slotId];
    const firstKey = Object.keys(input.slotTicketAvailabilities)[0];
    const slotRemaining =
      firstKey === undefined
        ? undefined
        : input.slotTicketAvailabilities[Number(firstKey)]?.[slotId];
    const slotLimit = typeof slotRemaining === 'number' ? slotRemaining - other : Number.NaN;

    if (input.newQty > slotLimit) {
      return {
        allowed: false,
        limit: typeof slotRemaining === 'number' ? slotRemaining : undefined,
        limitType: 'slot',
      };
    }

    const ticketLimit =
      slotTicketAvailable === 'unlimited'
        ? Number.POSITIVE_INFINITY
        : typeof slotTicketAvailable === 'number'
          ? slotTicketAvailable
          : Number.NaN;
    if (slotTicketAvailable !== 'unlimited' && input.newQty > ticketLimit) {
      return {
        allowed: false,
        limit: typeof slotTicketAvailable === 'number' ? slotTicketAvailable : undefined,
        limitType: 'ticket',
      };
    }
    return { allowed: true };
  }

  const ticketLimit =
    input.ticket.seatsMax === 0 && input.ticket.seatsAvailable === 0
      ? Number.MAX_SAFE_INTEGER
      : input.ticket.seatsAvailable || 0;
  if (input.newQty > ticketLimit) {
    return { allowed: false, limit: ticketLimit, limitType: 'ticket' };
  }

  const totalEventLimit = input.event.seatsLimited
    ? Math.min(input.event.seatsAvailable || 0, eventTotalSeats(input.event.tickets))
    : eventTotalSeats(input.event.tickets);
  const remaining = totalEventLimit - other;
  if (input.newQty > remaining) {
    return { allowed: false, limit: remaining, limitType: 'event' };
  }
  return { allowed: true };
}

/** `notifyLimit` (:256-263), in English; translations are the caller's. */
export function limitMessage(limit: number | undefined, type: LimitType): string {
  return !limit ? `No seats available for ${type}` : `Only ${limit} seats available for ${type}`;
}
