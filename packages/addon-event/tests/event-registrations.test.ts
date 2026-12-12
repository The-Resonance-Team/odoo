import { describe, expect, test } from 'bun:test';

import type { RegistrationsOpenInput, SeatAvailabilityCombination } from '../index';
import {
  computeRegistrationsOpen,
  computeRegistrationsSoldOut,
  getSeatsAvailability,
  SeatsAvailabilityError,
  verifySeatsAvailability,
} from '../index';

// Odoo 20 source: odoo-old/addons/event/models/event_event.py (pinned
// 67611077d3ee)
//   _compute_event_registrations_open    :298-336
//   _compute_event_registrations_sold_out:346-370
//   _get_seats_availability              :711-746
//   _verify_seats_availability           :748-791
// Odoo tests: test_event_internals.py, test_event_slot.py

const dt = (iso: string): Date => new Date(iso);

describe('getSeatsAvailability (_get_seats_availability, :711-746)', () => {
  // test_event_slot.py:234-320 (test_seats_slots_tickets): event seats_max 5,
  // slots with 2 and 4 available, tickets Classic (unlimited), Better (max 3),
  // VIP (max 1); 3 Classic registrations on slot 1, 1 Better on slot 2.
  const classic = { seatsMax: 0, seatsAvailable: 0 };
  const better = { seatsMax: 3, seatsAvailable: 3 };
  const vip = { seatsMax: 1, seatsAvailable: 1 };
  const combinations: SeatAvailabilityCombination[] = [
    { slot: { seatsAvailable: 2 }, ticket: classic, registered: 3 },
    { slot: { seatsAvailable: 2 }, ticket: better, registered: 0 },
    { slot: { seatsAvailable: 2 }, ticket: vip, registered: 0 },
    { slot: { seatsAvailable: 4 }, ticket: classic, registered: 3 },
    { slot: { seatsAvailable: 4 }, ticket: better, registered: 1 },
    { slot: { seatsAvailable: 4 }, ticket: vip, registered: 0 },
  ];

  test('the Odoo test expectation [2, 2, 1, 4, 2, 1]', () => {
    expect(
      getSeatsAvailability({ seatsLimited: true, seatsMax: 5, seatsAvailable: 5, combinations }),
    ).toEqual([2, 2, 1, 4, 2, 1]);
  });

  test('without tickets the slot availability is returned', () => {
    // test_event_slot.py:166-232 (test_seats_slots_notickets).
    expect(
      getSeatsAvailability({
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 5,
        combinations: [
          { slot: { seatsAvailable: 2 }, ticket: null },
          { slot: { seatsAvailable: 4 }, ticket: null },
        ],
      }),
    ).toEqual([2, 4]);
  });

  test('unconstrained values are null, ticket limits still apply', () => {
    expect(
      getSeatsAvailability({
        seatsLimited: false,
        seatsMax: 0,
        seatsAvailable: 0,
        combinations: [
          { slot: null, ticket: classic },
          { slot: null, ticket: better },
          { slot: null, ticket: vip },
        ],
      }),
    ).toEqual([null, 3, 1]);
  });
});

describe('verifySeatsAvailability (_verify_seats_availability, :748-791)', () => {
  // test_event_slot.py:166-232: ((first_slot, False, 2), (second_slot, False,
  // 4)) is fine, ((first_slot, False, 3),) and ((second_slot, False, 5),)
  // raise a ValidationError.
  const combinations = [
    { slot: { seatsAvailable: 2, displayName: 'Slot A' }, ticket: null, count: 3 },
  ];
  const input = { eventName: 'Test Event', seatsLimited: true, seatsMax: 5, seatsAvailable: 5 };

  test('a count within the remaining seats passes', () => {
    expect(() =>
      verifySeatsAvailability({
        ...input,
        combinations: [
          { slot: { seatsAvailable: 2, displayName: 'Slot A' }, ticket: null, count: 2 },
        ],
      }),
    ).not.toThrow();
  });

  test('an overflowing count raises the aggregated error', () => {
    expect(() => verifySeatsAvailability({ ...input, combinations })).toThrow(
      SeatsAvailabilityError,
    );
    expect(() => verifySeatsAvailability({ ...input, combinations })).toThrow(
      'There are not enough seats available for Test Event:\nSlot A: missing 1 seat(s)',
    );
  });

  test('the slot and ticket names are joined', () => {
    expect(() =>
      verifySeatsAvailability({
        ...input,
        combinations: [
          {
            slot: { seatsAvailable: 1, displayName: 'Slot A' },
            ticket: { seatsMax: 1, seatsAvailable: 1, name: 'VIP' },
            count: 2,
          },
        ],
      }),
    ).toThrow('VIP - Slot A: missing 1 seat(s)');
  });
});

describe('computeRegistrationsOpen (_compute_event_registrations_open, :298-336)', () => {
  const now = dt('2020-01-31T10:00:00Z');
  const base: RegistrationsOpenInput = {
    kanbanState: 'normal',
    registrationsStarted: true,
    dateEnd: dt('2020-02-04T08:00:00Z'),
    now,
    seatsLimited: false,
    seatsMax: 0,
    seatsAvailable: 0,
    isMultiSlots: false,
    eventSlotCount: 0,
    tickets: [],
    slots: [],
  };
  const ticket = {
    seatsMax: 2,
    seatsAvailable: 2,
    saleAvailable: true,
    isLaunched: true,
    isExpired: false,
  };

  test('time window, started flag and kanban state', () => {
    // test_event_internals.py:532-583 (test_event_registrable), frozen at
    // 2020-01-31 10:00.
    expect(computeRegistrationsOpen(base)).toBe(true);
    expect(computeRegistrationsOpen({ ...base, dateEnd: dt('2020-01-31T08:00:00Z') })).toBe(false);
    expect(computeRegistrationsOpen({ ...base, registrationsStarted: false })).toBe(false);
    expect(computeRegistrationsOpen({ ...base, kanbanState: 'cancel' })).toBe(false);
  });

  test('seats limit', () => {
    // event.seats_limited with seats_max 1 and no seat available closes.
    expect(
      computeRegistrationsOpen({ ...base, seatsLimited: true, seatsMax: 1, seatsAvailable: 0 }),
    ).toBe(false);
    expect(
      computeRegistrationsOpen({ ...base, seatsLimited: true, seatsMax: 1, seatsAvailable: 1 }),
    ).toBe(true);
    // Odoo tests seats_available for truthiness: a negative availability
    // (overbooked) still counts as open.
    expect(
      computeRegistrationsOpen({ ...base, seatsLimited: true, seatsMax: 1, seatsAvailable: -1 }),
    ).toBe(true);
  });

  test('tickets must be sellable', () => {
    expect(computeRegistrationsOpen({ ...base, tickets: [ticket] })).toBe(true);
    expect(
      computeRegistrationsOpen({ ...base, tickets: [{ ...ticket, saleAvailable: false }] }),
    ).toBe(false);
  });

  test('multi-slot events need a slot and an available slot/ticket pair', () => {
    // test_event_internals.py:584-653 (test_event_multi_slots_registrable).
    const multi = { ...base, isMultiSlots: true };
    expect(computeRegistrationsOpen({ ...multi, eventSlotCount: 0 })).toBe(false);
    expect(
      computeRegistrationsOpen({
        ...multi,
        eventSlotCount: 2,
        slots: [{ seatsAvailable: 2 }, { seatsAvailable: 2 }],
      }),
    ).toBe(true);
    expect(
      computeRegistrationsOpen({
        ...multi,
        eventSlotCount: 2,
        slots: [{ seatsAvailable: 2 }, { seatsAvailable: 2 }],
        tickets: [ticket],
      }),
    ).toBe(true);
    // All slots are sold out against the event maximum.
    expect(
      computeRegistrationsOpen({
        ...multi,
        seatsLimited: true,
        seatsMax: 1,
        seatsAvailable: 0,
        eventSlotCount: 2,
        slots: [{ seatsAvailable: 0 }, { seatsAvailable: 0 }],
        tickets: [ticket],
      }),
    ).toBe(false);
    // The ticket limit is exhausted for every slot.
    expect(
      computeRegistrationsOpen({
        ...multi,
        eventSlotCount: 2,
        slots: [{ seatsAvailable: 2 }, { seatsAvailable: 2 }],
        tickets: [{ ...ticket, seatsMax: 2 }],
        slotTicketRegistrations: [
          { slotIndex: 0, ticketIndex: 0, count: 2 },
          { slotIndex: 1, ticketIndex: 0, count: 2 },
        ],
      }),
    ).toBe(false);
    // An expired ticket is not open even with slots.
    expect(
      computeRegistrationsOpen({
        ...multi,
        eventSlotCount: 2,
        slots: [{ seatsAvailable: 2 }, { seatsAvailable: 2 }],
        tickets: [{ ...ticket, isExpired: true }],
      }),
    ).toBe(false);
  });
});

describe('computeRegistrationsSoldOut (_compute_event_registrations_sold_out, :346-370)', () => {
  const base = {
    seatsLimited: true,
    seatsMax: 1,
    seatsAvailable: 0,
    isMultiSlots: false,
    tickets: [],
    slots: [],
  };

  test('the event limit is exhausted', () => {
    expect(computeRegistrationsSoldOut(base)).toBe(true);
    expect(computeRegistrationsSoldOut({ ...base, seatsAvailable: 1 })).toBe(false);
    expect(computeRegistrationsSoldOut({ ...base, seatsLimited: false })).toBe(false);
  });

  test('a negative maximum limits and a negative availability is exhausted', () => {
    // Odoo tests seats_max and seats_available for truthiness: a negative
    // maximum still limits, and an overbooked availability is not > 0.
    expect(computeRegistrationsSoldOut({ ...base, seatsMax: -1, seatsAvailable: 0 })).toBe(true);
    expect(computeRegistrationsSoldOut({ ...base, seatsMax: 1, seatsAvailable: -1 })).toBe(true);
  });

  test('all tickets sold out', () => {
    const soldOut = { seatsMax: 1, seatsAvailable: 0, isSoldOut: true };
    expect(computeRegistrationsSoldOut({ ...base, seatsLimited: false, tickets: [soldOut] })).toBe(
      true,
    );
    expect(
      computeRegistrationsSoldOut({
        ...base,
        seatsLimited: false,
        tickets: [soldOut, { ...soldOut, isSoldOut: false }],
      }),
    ).toBe(false);
  });

  test('multi-slot events are sold out when no slot/ticket pair is available', () => {
    const ticket = { seatsMax: 1, seatsAvailable: 1, isSoldOut: false };
    expect(
      computeRegistrationsSoldOut({
        ...base,
        seatsLimited: false,
        isMultiSlots: true,
        tickets: [ticket],
        slots: [{ seatsAvailable: 0 }, { seatsAvailable: 0 }],
        slotTicketRegistrations: [
          { slotIndex: 0, ticketIndex: 0, count: 1 },
          { slotIndex: 1, ticketIndex: 0, count: 1 },
        ],
      }),
    ).toBe(true);
    expect(
      computeRegistrationsSoldOut({
        ...base,
        seatsLimited: false,
        isMultiSlots: true,
        tickets: [ticket],
        slots: [{ seatsAvailable: 1 }, { seatsAvailable: 0 }],
        slotTicketRegistrations: [{ slotIndex: 1, ticketIndex: 0, count: 1 }],
      }),
    ).toBe(false);
  });
});
