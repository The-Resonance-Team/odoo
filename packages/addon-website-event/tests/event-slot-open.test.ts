import { describe, expect, test } from 'bun:test';

import { filterOpenSlots } from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_slot.py:9-17
// (pinned 67611077d3ee).
// Odoo tests: odoo-old/addons/event/tests/test_event_slot.py (seat scenarios
// reused by test_event_multi_slots_registrable).

const dt = (iso: string): Date => new Date(iso);
const now = dt('2020-07-06T10:00:00Z');
const future = dt('2020-07-07T09:00:00Z');
const past = dt('2020-07-05T09:00:00Z');

describe('filterOpenSlots (event_slot.py:9-17)', () => {
  test('past slots are dropped', () => {
    expect(
      filterOpenSlots({
        now,
        seatsLimited: false,
        seatsMax: 0,
        seatsAvailable: 0,
        slots: [{ startDatetime: past, seatsAvailable: 5 }],
      }),
    ).toEqual([]);
  });

  test('unconstrained events keep future slots', () => {
    const slot = { startDatetime: future, seatsAvailable: 0 };
    expect(
      filterOpenSlots({
        now,
        seatsLimited: false,
        seatsMax: 0,
        seatsAvailable: 0,
        slots: [slot],
      }),
    ).toEqual([slot]);
  });

  test('a limited event needs a positive slot availability', () => {
    const open = { startDatetime: future, seatsAvailable: 2 };
    const soldOut = { startDatetime: future, seatsAvailable: 0 };
    expect(
      filterOpenSlots({
        now,
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 5,
        slots: [open, soldOut],
      }),
    ).toEqual([open]);
  });

  test('one available ticket keeps the slot', () => {
    const slot = {
      startDatetime: future,
      seatsAvailable: 2,
      tickets: [
        { seatsMax: 3, seatsAvailable: 0, registered: 3 },
        { seatsMax: 3, seatsAvailable: 1, registered: 2 },
      ],
    };
    expect(
      filterOpenSlots({
        now,
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 5,
        slots: [slot],
      }),
    ).toEqual([slot]);
  });

  test('every sold-out ticket combination drops the slot', () => {
    const slot = {
      startDatetime: future,
      seatsAvailable: 2,
      tickets: [{ seatsMax: 3, seatsAvailable: 0, registered: 3 }],
    };
    expect(
      filterOpenSlots({
        now,
        seatsLimited: true,
        seatsMax: 5,
        seatsAvailable: 5,
        slots: [slot],
      }),
    ).toEqual([]);
  });

  test('a slot start equal to now is not open', () => {
    expect(
      filterOpenSlots({
        now,
        seatsLimited: false,
        seatsMax: 0,
        seatsAvailable: 0,
        slots: [{ startDatetime: now, seatsAvailable: 5 }],
      }),
    ).toEqual([]);
  });
});
