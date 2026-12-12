// Pure ports of event.event registration availability computes.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   _compute_event_registrations_open     :298-336
//   _compute_event_registrations_sold_out :346-370
// The ORM searches, ticket computes and writes stay in the caller; ticket
// is_launched/is_expired/sale_available/is_sold_out are inputs.

import { getSeatsAvailability, type SlotSeats, type TicketSeats } from './event-seats-availability';

export interface TicketOpenValues extends TicketSeats {
  readonly saleAvailable: boolean;
  readonly isLaunched: boolean;
  readonly isExpired: boolean;
}

export interface SlotTicketRegistration {
  readonly slotIndex: number;
  readonly ticketIndex: number;
  readonly count: number;
}

function registrationsFor(
  entries: readonly SlotTicketRegistration[],
  slotIndex: number,
  ticketIndex: number,
): number {
  return (
    entries.find((entry) => entry.slotIndex === slotIndex && entry.ticketIndex === ticketIndex)
      ?.count ?? 0
  );
}

export interface RegistrationsOpenInput {
  readonly kanbanState: string;
  readonly registrationsStarted: boolean;
  readonly dateEnd: Date | null;
  readonly now: Date;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly isMultiSlots: boolean;
  readonly eventSlotCount: number;
  readonly tickets: readonly TicketOpenValues[];
  readonly slots: readonly SlotSeats[];
  readonly slotTicketRegistrations?: readonly SlotTicketRegistration[];
}

/**
 * `_compute_event_registrations_open` (event_event.py:298-336): open while
 * not cancelled, started, not ended, with seats and a sellable ticket (or
 * slot/ticket availability in the multi-slot case). Odoo tests the seat
 * values for truthiness, so a negative availability (overbooked) is still
 * open and a negative maximum still limits.
 */
export function computeRegistrationsOpen(input: RegistrationsOpenInput): boolean {
  const dateEndOpen = input.dateEnd ? input.dateEnd >= input.now : true;
  const seatsOpen = !input.seatsLimited || !input.seatsMax || input.seatsAvailable !== 0;
  const entries = input.slotTicketRegistrations ?? [];
  const ticketsOpen = input.isMultiSlots
    ? input.tickets.length === 0 ||
      input.tickets.some(
        (ticket, ticketIndex) =>
          ticket.isLaunched &&
          !ticket.isExpired &&
          getSeatsAvailability({
            seatsLimited: input.seatsLimited,
            seatsMax: input.seatsMax,
            seatsAvailable: input.seatsAvailable,
            combinations: input.slots.map((slot, slotIndex) => ({
              slot,
              ticket,
              registered: registrationsFor(entries, slotIndex, ticketIndex),
            })),
          }).some((available) => available === null || available > 0),
      )
    : input.tickets.length === 0 || input.tickets.some((ticket) => ticket.saleAvailable);
  const multiSlotsOpen = input.isMultiSlots ? input.eventSlotCount > 0 && ticketsOpen : ticketsOpen;
  return (
    input.kanbanState !== 'cancel' &&
    input.registrationsStarted &&
    dateEndOpen &&
    seatsOpen &&
    multiSlotsOpen
  );
}

export interface TicketSoldOutValues extends TicketSeats {
  readonly isSoldOut: boolean;
}

export interface RegistrationsSoldOutInput {
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly isMultiSlots: boolean;
  readonly tickets: readonly TicketSoldOutValues[];
  readonly slots: readonly SlotSeats[];
  readonly slotTicketRegistrations?: readonly SlotTicketRegistration[];
}

/**
 * `_compute_event_registrations_sold_out` (event_event.py:346-370): sold out
 * when the event limit is exhausted, or every ticket (or slot/ticket pair for
 * multi-slot events) is sold out. A non-zero maximum limits even when
 * negative, as Odoo's truthiness does.
 */
export function computeRegistrationsSoldOut(input: RegistrationsSoldOutInput): boolean {
  const entries = input.slotTicketRegistrations ?? [];
  const ticketsSoldOut =
    input.tickets.length > 0 &&
    (input.isMultiSlots
      ? !getSeatsAvailability({
          seatsLimited: input.seatsLimited,
          seatsMax: input.seatsMax,
          seatsAvailable: input.seatsAvailable,
          combinations: input.slots.flatMap((slot, slotIndex) =>
            input.tickets.map((ticket, ticketIndex) => ({
              slot,
              ticket,
              registered: registrationsFor(entries, slotIndex, ticketIndex),
            })),
          ),
        }).some((available) => available === null || available > 0)
      : input.tickets.every((ticket) => ticket.isSoldOut));
  return (
    (input.seatsLimited && input.seatsMax !== 0 && !(input.seatsAvailable > 0)) || ticketsSoldOut
  );
}
