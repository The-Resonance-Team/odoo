import { describe, expect, test } from 'bun:test';

import {
  computeRegistrationsStarted,
  computeSeats,
  computeSeatsLimited,
  computeSeatsMax,
  computeStartSaleDate,
  onchangeSeatsMax,
} from '../index';

// Odoo 20 source: odoo-old/addons/event/models/event_event.py (pinned
// 67611077d3ee)
//   _compute_seats                       :253-285
//   _compute_event_registrations_started :287-296
//   _compute_start_sale_date             :338-344
//   _compute_seats_max                   :453-463
//   _compute_seats_limited               :465-475
//   _onchange_seats_max                  :621-632
// Odoo tests: odoo-old/addons/event/tests/test_event_internals.py

const dt = (iso: string): Date => new Date(iso);

describe('computeSeats (_compute_seats, :253-285)', () => {
  const base = {
    seatsMax: 30,
    eventSlotCount: 1,
    isMultiSlots: false,
    openRegistrations: 5,
    doneRegistrations: 1,
  };

  test('open registrations are reserved and done ones used', () => {
    // test_event_internals.py:685-785 (test_event_seats): 5 open + 1 done of
    // 30 seats => available 24, taken 6.
    expect(computeSeats(base)).toEqual({
      seatsReserved: 5,
      seatsUsed: 1,
      seatsAvailable: 24,
      seatsTaken: 6,
    });
    // One open registration archived: reserved 4, available 25, taken 5.
    expect(computeSeats({ ...base, openRegistrations: 4 })).toEqual({
      seatsReserved: 4,
      seatsUsed: 1,
      seatsAvailable: 25,
      seatsTaken: 5,
    });
  });

  test('multi-slot events apply the maximum per slot', () => {
    // test_event_internals.py:584-653 (test_event_multi_slots_registrable):
    // seats_max 1 over two slots, one registration each -> available 0.
    expect(
      computeSeats({
        seatsMax: 1,
        eventSlotCount: 2,
        isMultiSlots: true,
        openRegistrations: 2,
        doneRegistrations: 0,
      }),
    ).toEqual({
      seatsReserved: 2,
      seatsUsed: 0,
      seatsAvailable: 0,
      seatsTaken: 2,
    });
  });

  test('a non-positive maximum leaves the available seats at zero', () => {
    expect(
      computeSeats({
        seatsMax: 0,
        eventSlotCount: 0,
        isMultiSlots: false,
        openRegistrations: 0,
        doneRegistrations: 0,
      }).seatsAvailable,
    ).toBe(0);
  });
});

describe('computeRegistrationsStarted and computeStartSaleDate (:287-296, :338-344)', () => {
  const now = dt('2020-01-31T10:00:00Z');

  test('registrations start at the earliest sale date, or without one', () => {
    expect(computeRegistrationsStarted({ startSaleDatetime: null, now })).toBe(true);
    expect(
      computeRegistrationsStarted({ startSaleDatetime: dt('2020-01-31T09:00:00Z'), now }),
    ).toBe(true);
    expect(
      computeRegistrationsStarted({ startSaleDatetime: dt('2020-01-31T11:00:00Z'), now }),
    ).toBe(false);
  });

  test('the earliest start among non-expired tickets, only if all have one', () => {
    // test_event_internals.py:1062-1130 (test_event_ticket_fields) sets and
    // clears ticket sale dates; the event start is their minimum.
    expect(computeStartSaleDate([])).toBeNull();
    expect(
      computeStartSaleDate([
        { startSaleDatetime: dt('2020-02-10T00:00:00Z'), isExpired: false },
        { startSaleDatetime: dt('2020-01-10T00:00:00Z'), isExpired: false },
      ]),
    ).toEqual(dt('2020-01-10T00:00:00Z'));
    expect(
      computeStartSaleDate([
        { startSaleDatetime: dt('2020-01-10T00:00:00Z'), isExpired: false },
        { startSaleDatetime: null, isExpired: false },
      ]),
    ).toBeNull();
    // Expired tickets are ignored.
    expect(
      computeStartSaleDate([{ startSaleDatetime: dt('2020-01-10T00:00:00Z'), isExpired: true }]),
    ).toBeNull();
  });
});

describe('computeSeatsMax and computeSeatsLimited (:453-475)', () => {
  test('event type seats maximum and limitation', () => {
    // test_event_internals.py:113-176 (test_event_configuration_from_type)
    // and :1236-1254 (test_event_type_fields).
    expect(computeSeatsMax({ hasEventType: false, eventTypeSeatsMax: 0, seatsMax: 5 })).toBe(5);
    expect(computeSeatsMax({ hasEventType: false, eventTypeSeatsMax: 0, seatsMax: 0 })).toBe(0);
    expect(computeSeatsMax({ hasEventType: true, eventTypeSeatsMax: 30, seatsMax: 5 })).toBe(30);
    expect(computeSeatsMax({ hasEventType: true, eventTypeSeatsMax: 0, seatsMax: 30 })).toBe(0);
  });

  test('the type limitation wins and false stays false', () => {
    expect(
      computeSeatsLimited({
        hasEventType: true,
        eventTypeHasSeatsLimitation: true,
        seatsLimited: false,
      }),
    ).toBe(true);
    expect(
      computeSeatsLimited({
        hasEventType: true,
        eventTypeHasSeatsLimitation: false,
        seatsLimited: true,
      }),
    ).toBe(false);
    expect(
      computeSeatsLimited({
        hasEventType: true,
        eventTypeHasSeatsLimitation: true,
        seatsLimited: true,
      }),
    ).toBe(true);
    expect(
      computeSeatsLimited({
        hasEventType: false,
        eventTypeHasSeatsLimitation: false,
        seatsLimited: true,
      }),
    ).toBe(false);
  });
});

describe('onchangeSeatsMax (_onchange_seats_max, :621-632)', () => {
  const warning = {
    title: 'Update the limit of registrations?',
    message:
      'There are more registrations than this limit, the event will be sold out and the extra registrations will remain.',
  };

  test('warns when the limit is at or below the registrations', () => {
    expect(
      onchangeSeatsMax({
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 0,
        isMultiSlots: false,
        slotCount: 0,
      }),
    ).toEqual(warning);
    expect(
      onchangeSeatsMax({
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 1,
        isMultiSlots: false,
        slotCount: 0,
      }),
    ).toBeNull();
  });

  test('multi-slot events warn only when they have slots', () => {
    const base = { seatsLimited: true, seatsMax: 5, seatsAvailable: 0, isMultiSlots: true };
    expect(onchangeSeatsMax({ ...base, slotCount: 0 })).toBeNull();
    expect(onchangeSeatsMax({ ...base, slotCount: 2 })).toEqual(warning);
  });
});
