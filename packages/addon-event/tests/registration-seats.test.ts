import { describe, expect, test } from 'bun:test';
import type { SeatCheckRegistration } from '../registration';
import { computeRemainingEntries, planSeatAvailabilityChecks } from '../registration';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), _check_seats_availability :102-113 and
// _compute_remaining_entries :191-203. Odoo cases:
// odoo-old/addons/event/tests/test_event_internals.py (test_event_seats,
// test_registration_remaining_entries).

function registration(overrides: Partial<SeatCheckRegistration>): SeatCheckRegistration {
  return {
    id: 1n,
    eventId: 10n,
    state: 'open',
    active: true,
    slotId: null,
    ticketId: null,
    ...overrides,
  };
}

describe('planSeatAvailabilityChecks', () => {
  test('only active open and done registrations are checked', () => {
    // test_event_seats: archived registrations free a seat and draft ones
    // are not reserved.
    const rows = planSeatAvailabilityChecks([
      registration({ id: 1n, state: 'open' }),
      registration({ id: 2n, state: 'done' }),
      registration({ id: 3n, state: 'draft' }),
      registration({ id: 4n, state: 'cancel' }),
      registration({ id: 5n, state: 'open', active: false }),
    ]);
    expect([...rows.keys()]).toEqual([10n]);
    expect(rows.get(10n)).toEqual([[null, null, 0]]);
  });

  test('one row per distinct slot and ticket pair, grouped by event', () => {
    const rows = planSeatAvailabilityChecks([
      registration({ id: 1n, eventId: 10n, slotId: 1n, ticketId: 2n }),
      registration({ id: 2n, eventId: 10n, slotId: 1n, ticketId: 2n }),
      registration({ id: 3n, eventId: 10n, slotId: 1n, ticketId: 3n }),
      registration({ id: 4n, eventId: 11n, slotId: null, ticketId: 2n }),
    ]);
    expect(rows.get(10n)).toEqual([
      [1n, 2n, 0],
      [1n, 3n, 0],
    ]);
    expect(rows.get(11n)).toEqual([[null, 2n, 0]]);
  });

  test('nothing checked gives no groups', () => {
    expect(planSeatAvailabilityChecks([]).size).toBe(0);
    expect(planSeatAvailabilityChecks([registration({ active: false })]).size).toBe(0);
  });
});

describe('computeRemainingEntries', () => {
  test('a main registration with a multi-entry ticket keeps the difference', () => {
    // test_registration_remaining_entries: a ticket with entry_limit 3
    // starts at 3 and drops by one per attendance.
    expect(
      computeRemainingEntries({ ticketEntryLimit: 3, mainRegistrationId: null, state: 'open' }, 0),
    ).toBe(3);
    expect(
      computeRemainingEntries({ ticketEntryLimit: 3, mainRegistrationId: null, state: 'open' }, 1),
    ).toBe(2);
  });

  test('the count never goes below zero', () => {
    expect(
      computeRemainingEntries({ ticketEntryLimit: 2, mainRegistrationId: null, state: 'open' }, 5),
    ).toBe(0);
  });

  test('a done registration, a sub-registration or a single-entry ticket is zero', () => {
    expect(
      computeRemainingEntries({ ticketEntryLimit: 3, mainRegistrationId: null, state: 'done' }, 0),
    ).toBe(0);
    expect(
      computeRemainingEntries({ ticketEntryLimit: 3, mainRegistrationId: 1n, state: 'open' }, 0),
    ).toBe(0);
    expect(
      computeRemainingEntries({ ticketEntryLimit: 1, mainRegistrationId: null, state: 'open' }, 0),
    ).toBe(0);
    expect(
      computeRemainingEntries({ ticketEntryLimit: 0, mainRegistrationId: null, state: 'open' }, 0),
    ).toBe(0);
  });
});
