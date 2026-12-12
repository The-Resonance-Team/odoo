// Pure ports of event.event.ticket computes.
// Source: odoo-old/addons/event/models/event_ticket.py (pinned 67611077d3ee)
//   default_get             :18-23
//   _compute_is_expired     :56-65
//   _compute_is_launched    :67-77
//   _compute_sale_available :79-82
//   _compute_seats          :84-112
//   _compute_is_sold_out    :114-120
//   _compute_display_name   :148-169
//   _get_current_limit_per_order :171-188
//   _get_ticket_multiline_description :190-194
//   _set_tz_context         :196-198
// The SQL aggregation, the registry reads and the writes stay in the caller.

import { contextTimestamp } from './dates';
import { computeSeatsFromCounts, type SeatsValues } from './seats';

/** `_set_tz_context` (:196-198): the event timezone, UTC when unset. */
export function ticketTimeZone(dateTz: string | null): string {
  return dateTz || 'UTC';
}

export interface TicketSaleWindowInput {
  readonly startSaleDatetime: Date | null;
  readonly endSaleDatetime: Date | null;
  readonly now: Date;
  /** `event_id.date_tz` resolved by `ticketTimeZone`. */
  readonly timeZone: string;
}

/** `_compute_is_expired` (:56-65): the end sale date is past, compared in the event timezone. */
export function computeIsExpired(input: TicketSaleWindowInput): boolean {
  if (!input.endSaleDatetime) {
    return false;
  }
  const current = contextTimestamp(input.now, input.timeZone);
  const end = contextTimestamp(input.endSaleDatetime, input.timeZone);
  return end.getTime() < current.getTime();
}

/** `_compute_is_launched` (:67-77): no start date, or the start sale date has come. */
export function computeIsLaunched(input: TicketSaleWindowInput): boolean {
  if (!input.startSaleDatetime) {
    return true;
  }
  const current = contextTimestamp(input.now, input.timeZone);
  const start = contextTimestamp(input.startSaleDatetime, input.timeZone);
  return start.getTime() <= current.getTime();
}

export interface SaleAvailableInput {
  readonly isLaunched: boolean;
  readonly isExpired: boolean;
  readonly isSoldOut: boolean;
}

/** `_compute_sale_available` (:79-82). */
export function computeSaleAvailable(input: SaleAvailableInput): boolean {
  return input.isLaunched && !input.isExpired && !input.isSoldOut;
}

export interface IsSoldOutInput {
  readonly seatsLimited: boolean;
  readonly seatsAvailable: number;
  readonly eventRegistrationsSoldOut: boolean;
}

/** `_compute_is_sold_out` (:114-120). */
export function computeIsSoldOut(input: IsSoldOutInput): boolean {
  return (input.seatsLimited && !input.seatsAvailable) || input.eventRegistrationsSoldOut;
}

export interface TicketSeatsInput {
  /** Active registrations per state; only open and done count. */
  readonly countsByState: Readonly<Record<string, number>>;
  readonly seatsMax: number;
}

export type TicketSeats = SeatsValues;

/** `_compute_seats` (:84-112): reserved (open) and used (done) seats, availability only under a max. */
export function computeTicketSeats(input: TicketSeatsInput): TicketSeats {
  return computeSeatsFromCounts(input.countsByState, input.seatsMax);
}

export interface TicketDisplayNameInput {
  readonly name: string;
  readonly seatsMax: number;
  readonly eventIsMultiSlots: boolean;
  readonly seatsAvailable: number;
  /** The `name_with_seats_availability` context. */
  readonly nameWithSeatsAvailability: boolean;
  /** `formatLang(env, seats_available, digits=0)`; the plain integer by default. */
  readonly formattedSeatsAvailable?: string;
}

/**
 * `_compute_display_name` (:148-169): without the context the name; with it,
 * the availability suffix unless the ticket has no max or the event has
 * slots. Odoo formats the count with formatLang, so the caller may pass it.
 */
export function computeTicketDisplayName(input: TicketDisplayNameInput): string {
  if (!input.nameWithSeatsAvailability) {
    return input.name;
  }
  if (!input.seatsMax || input.eventIsMultiSlots) {
    return input.name;
  }
  if (!input.seatsAvailable) {
    return `${input.name} (Sold out)`;
  }
  const count = input.formattedSeatsAvailable ?? String(input.seatsAvailable);
  return `${input.name} (${count} seats remaining)`;
}

export interface TicketLimitRow {
  readonly ticketId: number;
  readonly limitMaxPerOrder: number;
  /** `event._get_seats_availability([(eventSlot, ticket)])`; null means no limit. */
  readonly seatsAvailable: number | null;
}

export interface CurrentLimitPerOrderInput {
  readonly tickets: readonly TicketLimitRow[];
  readonly eventMaxTickets: number;
  /** `event_slot.seats_available` when a slot is given, null without one. */
  readonly eventSlotSeatsAvailable: number | null;
  readonly eventSeatsLimited: boolean;
  readonly eventSeatsAvailable: number;
}

/**
 * `_get_current_limit_per_order` (:171-188): per ticket, the order limit
 * bounded by the seats available, or the event's own availability under the
 * False key when there is no ticket.
 */
export function computeCurrentLimitPerOrder(
  input: CurrentLimitPerOrderInput,
): Map<number | null, number> {
  const availabilities = new Map<number | null, number>();
  if (input.tickets.length > 0) {
    for (const ticket of input.tickets) {
      let seatsAvailable: number;
      if (ticket.seatsAvailable === null) {
        seatsAvailable = ticket.limitMaxPerOrder || input.eventMaxTickets;
      } else {
        seatsAvailable = Math.min(
          ticket.limitMaxPerOrder || ticket.seatsAvailable,
          ticket.seatsAvailable,
        );
      }
      availabilities.set(ticket.ticketId, seatsAvailable);
    }
    return availabilities;
  }
  availabilities.set(
    null,
    input.eventSlotSeatsAvailable !== null
      ? input.eventSlotSeatsAvailable
      : input.eventSeatsLimited
        ? input.eventSeatsAvailable
        : input.eventMaxTickets,
  );
  return availabilities;
}

export interface DefaultTicketNameInput {
  readonly fields: readonly string[];
  /** `res.get('name')` before the default is applied. */
  readonly currentName: string | null;
  /** `default_event_name` context. */
  readonly eventName: string | null;
}

/**
 * `default_get` (:18-23): a ticket with no name, or the generic
 * 'Registration', gets 'Registration for <event>' when the event name is in
 * the context.
 */
export function computeDefaultTicketName(input: DefaultTicketNameInput): string | null {
  const generic = !input.currentName || input.currentName === 'Registration';
  if (input.fields.includes('name') && generic && input.eventName) {
    return `Registration for ${input.eventName}`;
  }
  return input.currentName;
}

/** `_get_ticket_multiline_description` (:190-194): the event display name. */
export function computeTicketMultilineDescription(eventDisplayName: string): string {
  return eventDisplayName;
}
