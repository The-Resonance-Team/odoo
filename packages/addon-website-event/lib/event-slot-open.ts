// Pure port of the open slot filter.
// Source: odoo-old/addons/website_event/models/event_slot.py (pinned
// 67611077d3ee)
//   _filter_open_slots :9-17
// The search, the recordset filtering and the writes stay in the caller.
// Seats availability is addon-event's getSeatsAvailability.

import { getSeatsAvailability } from '@odoo/addon-event';

export interface OpenSlotTicket {
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  /** Registrations of this slot and ticket. */
  readonly registered?: number;
}

export interface OpenSlotCandidate {
  readonly startDatetime: Date;
  readonly seatsAvailable: number;
  /** `event_ticket_ids`; empty means the generic no-ticket entry. */
  readonly tickets?: readonly OpenSlotTicket[];
}

export interface FilterOpenSlotsInput {
  /** `datetime.now()`, the naive value Odoo compares with slot start dates. */
  readonly now: Date;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly slots: readonly OpenSlotCandidate[];
}

/**
 * `_filter_open_slots` (:9-17): future slots with at least one slot/ticket
 * combination whose availability is unconstrained or positive.
 */
export function filterOpenSlots(input: FilterOpenSlotsInput): OpenSlotCandidate[] {
  return input.slots.filter((slot) => {
    if (slot.startDatetime <= input.now) return false;
    const tickets: readonly (OpenSlotTicket | null)[] =
      slot.tickets && slot.tickets.length > 0 ? slot.tickets : [null];
    const availabilities = getSeatsAvailability({
      seatsLimited: input.seatsLimited,
      seatsMax: input.seatsMax,
      seatsAvailable: input.seatsAvailable,
      combinations: tickets.map((ticket) => ({
        slot: { seatsAvailable: slot.seatsAvailable },
        ticket: ticket
          ? { seatsMax: ticket.seatsMax, seatsAvailable: ticket.seatsAvailable }
          : null,
        registered: ticket?.registered,
      })),
    });
    return availabilities.some((availability) => availability === null || availability > 0);
  });
}
