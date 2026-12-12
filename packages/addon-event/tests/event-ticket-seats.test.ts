import { describe, expect, test } from 'bun:test';

import { computeSeatsFromCounts, computeSlotIsSoldOut, computeSlotSeats } from '../index';
import { computeIsSoldOut, computeTicketSeats } from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_ticket.py:84-120 and
// event_slot.py:106-139 (pinned 67611077d3ee).
// Odoo cases: odoo-old/addons/event/tests/test_event_internals.py
//   test_event_ticket_fields :1062-1204 (seats after archiving)
// and odoo-old/addons/event/tests/test_event_slot.py
//   test_assert_initial_values :144-164

describe('computeTicketSeats (_compute_seats, event_ticket.py:84-112)', () => {
  test('one open and one done registration of a 30-seat ticket', () => {
    // test_event_ticket_fields: reg_open + reg_done give reserved 1,
    // used 1, available 28.
    expect(computeTicketSeats({ countsByState: { open: 1, done: 1 }, seatsMax: 30 })).toEqual({
      seatsReserved: 1,
      seatsUsed: 1,
      seatsAvailable: 28,
      seatsTaken: 2,
    });
  });

  test('archiving a registration returns its seats', () => {
    // done archived: used 0; open archived: reserved 0.
    expect(
      computeTicketSeats({ countsByState: { open: 1, done: 0 }, seatsMax: 30 }).seatsAvailable,
    ).toBe(29);
    expect(
      computeTicketSeats({ countsByState: { open: 0, done: 1 }, seatsMax: 30 }).seatsAvailable,
    ).toBe(29);
    expect(computeTicketSeats({ countsByState: {}, seatsMax: 30 }).seatsAvailable).toBe(30);
  });

  test('a seat maximum of 0 has no availability to report', () => {
    expect(computeTicketSeats({ countsByState: { open: 1 }, seatsMax: 0 }).seatsAvailable).toBe(0);
  });

  test('only open and done count', () => {
    expect(computeSeatsFromCounts({ open: 1, done: 2, draft: 5, cancel: 4 }, 10)).toEqual({
      seatsReserved: 1,
      seatsUsed: 2,
      seatsAvailable: 7,
      seatsTaken: 3,
    });
  });
});

describe('computeSlotSeats (_compute_seats, event_slot.py:111-139)', () => {
  test('the event maximum applies to each slot (test_assert_initial_values:144-164)', () => {
    // event seats_max 5; first slot 3 open registrations, second 1.
    expect(computeSlotSeats({ countsByState: { open: 3 }, eventSeatsMax: 5 })).toEqual({
      seatsReserved: 3,
      seatsUsed: 0,
      seatsAvailable: 2,
      seatsTaken: 3,
    });
    expect(computeSlotSeats({ countsByState: { open: 1 }, eventSeatsMax: 5 })).toEqual({
      seatsReserved: 1,
      seatsUsed: 0,
      seatsAvailable: 4,
      seatsTaken: 1,
    });
  });

  test('done registrations are used seats', () => {
    expect(computeSlotSeats({ countsByState: { open: 1, done: 2 }, eventSeatsMax: 5 })).toEqual({
      seatsReserved: 1,
      seatsUsed: 2,
      seatsAvailable: 2,
      seatsTaken: 3,
    });
  });
});

describe('sold out flags', () => {
  test('a limited ticket without availability is sold out (_compute_is_sold_out, event_ticket.py:114-120)', () => {
    expect(
      computeIsSoldOut({ seatsLimited: true, seatsAvailable: 0, eventRegistrationsSoldOut: false }),
    ).toBe(true);
    expect(
      computeIsSoldOut({ seatsLimited: true, seatsAvailable: 2, eventRegistrationsSoldOut: false }),
    ).toBe(false);
    expect(
      computeIsSoldOut({ seatsLimited: false, seatsAvailable: 0, eventRegistrationsSoldOut: true }),
    ).toBe(true);
  });

  test('a limited slot without availability is sold out (test_event_multi_slots_registrable:584-653)', () => {
    // With event seats_max 1 and one registration per slot, both slots are
    // sold out.
    expect(computeSlotIsSoldOut({ eventSeatsLimited: true, seatsAvailable: 0 })).toBe(true);
    expect(computeSlotIsSoldOut({ eventSeatsLimited: true, seatsAvailable: 1 })).toBe(false);
    expect(computeSlotIsSoldOut({ eventSeatsLimited: false, seatsAvailable: 0 })).toBe(false);
  });
});
