// Pure ports of the event.registration seat and entry counts.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   _check_seats_availability  :102-113
//   _compute_remaining_entries :191-203
// event._verify_seats_availability and the ORM read_group stay in the caller.

import type { RegistrationState } from './types';

export interface SeatCheckRegistration {
  readonly id: bigint;
  readonly eventId: bigint;
  readonly state: RegistrationState;
  readonly active: boolean;
  readonly slotId: bigint | null;
  readonly ticketId: bigint | null;
}

/** One `(slot, ticket, 0)` row handed to `_verify_seats_availability`. */
export type SeatCheckRow = readonly [slotId: bigint | null, ticketId: bigint | null, zero: 0];

/**
 * `_check_seats_availability` (:102-113): only active open/done registrations
 * are checked; per event, the read_group produces one row per distinct
 * (slot, ticket) pair with a zero count. The grouping ignores the row count,
 * like the source comprehension.
 *
 * Odoo gets the groups from SQL, whose order is unspecified; the port keeps
 * the first occurrence order of the input.
 */
export function planSeatAvailabilityChecks(
  registrations: readonly SeatCheckRegistration[],
): Map<bigint, SeatCheckRow[]> {
  const rowsByEvent = new Map<bigint, SeatCheckRow[]>();
  const seen = new Set<string>();
  for (const registration of registrations) {
    const checked =
      (registration.state === 'open' || registration.state === 'done') && registration.active;
    if (!checked) {
      continue;
    }
    let rows = rowsByEvent.get(registration.eventId);
    if (!rows) {
      rows = [];
      rowsByEvent.set(registration.eventId, rows);
    }
    const key = `${registration.eventId}:${registration.slotId}:${registration.ticketId}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    rows.push([registration.slotId, registration.ticketId, 0]);
  }
  return rowsByEvent;
}

export interface RemainingEntriesValues {
  readonly ticketEntryLimit: number;
  readonly mainRegistrationId: bigint | null;
  readonly state: RegistrationState;
}

/**
 * `_compute_remaining_entries` (:191-203): a main registration in a non-done
 * state with a ticket entry limit above one keeps `limit - done
 * sub-registrations`, floored at zero; everything else is zero.
 */
export function computeRemainingEntries(
  registration: RemainingEntriesValues,
  doneSubRegistrationCount: number,
): number {
  if (
    registration.ticketEntryLimit > 1 &&
    registration.mainRegistrationId == null &&
    registration.state !== 'done'
  ) {
    return Math.max(0, registration.ticketEntryLimit - doneSubRegistrationCount);
  }
  return 0;
}
