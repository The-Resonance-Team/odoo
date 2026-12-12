import { describe, expect, test } from 'bun:test';

import {
  computeCurrentLimitPerOrder,
  computeDefaultTicketName,
  computeIsExpired,
  computeIsLaunched,
  computeSaleAvailable,
  computeTicketSeatsLimited,
  computeTicketDisplayName,
  computeTicketMultilineDescription,
  ticketTimeZone,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_ticket.py (pinned
// 67611077d3ee)
//   default_get                    :18-23
//   _compute_is_expired            :56-65
//   _compute_is_launched           :67-77
//   _compute_sale_available        :79-82
//   _compute_display_name          :148-169
//   _get_current_limit_per_order   :171-188
//   _get_ticket_multiline_description :190-194
//   _set_tz_context                :196-198
// and event_type_ticket.py:27-30 for seats_limited.
// Odoo case: odoo-old/addons/event/tests/test_event_internals.py
//   test_event_ticket_fields :1062-1204

const dt = (iso: string): Date => new Date(iso);
const now = dt('2020-01-31T10:00:00Z');
const timeZone = ticketTimeZone('Europe/Brussels');

describe('ticket sale window (test_event_ticket_fields:1062-1204)', () => {
  test('the timezone falls back to UTC (_set_tz_context, :196-198)', () => {
    expect(ticketTimeZone('Europe/Brussels')).toBe('Europe/Brussels');
    expect(ticketTimeZone(null)).toBe('UTC');
  });

  test('the sale window follows end and start dates', () => {
    // end 2020-02-10 23:59:59, start unset: on sale.
    expect(
      computeIsLaunched({ startSaleDatetime: null, endSaleDatetime: null, now, timeZone }),
    ).toBe(true);
    expect(
      computeIsExpired({
        startSaleDatetime: null,
        endSaleDatetime: dt('2020-02-10T23:59:59Z'),
        now,
        timeZone,
      }),
    ).toBe(false);
    // end 2020-01-20: expired.
    expect(
      computeIsExpired({
        startSaleDatetime: null,
        endSaleDatetime: dt('2020-01-20T23:59:59Z'),
        now,
        timeZone,
      }),
    ).toBe(true);
    // start 2020-02-10: not launched yet, not expired with a later end.
    expect(
      computeIsLaunched({
        startSaleDatetime: dt('2020-02-10T00:00:00Z'),
        endSaleDatetime: null,
        now,
        timeZone,
      }),
    ).toBe(false);
    expect(
      computeIsExpired({
        startSaleDatetime: null,
        endSaleDatetime: dt('2020-02-20T23:59:59Z'),
        now,
        timeZone,
      }),
    ).toBe(false);
    // start today at 00:00: launched; at 11:00: not yet (now is 10:00).
    expect(
      computeIsLaunched({
        startSaleDatetime: dt('2020-01-31T00:00:00Z'),
        endSaleDatetime: null,
        now,
        timeZone,
      }),
    ).toBe(true);
    expect(
      computeIsLaunched({
        startSaleDatetime: dt('2020-01-31T11:00:00Z'),
        endSaleDatetime: null,
        now,
        timeZone,
      }),
    ).toBe(false);
    // end before now: expired.
    expect(
      computeIsExpired({
        startSaleDatetime: null,
        endSaleDatetime: dt('2020-01-31T09:00:00Z'),
        now,
        timeZone,
      }),
    ).toBe(true);
  });

  test('sale is available only when launched, not expired and not sold out', () => {
    expect(computeSaleAvailable({ isLaunched: true, isExpired: false, isSoldOut: false })).toBe(
      true,
    );
    expect(computeSaleAvailable({ isLaunched: false, isExpired: false, isSoldOut: false })).toBe(
      false,
    );
    expect(computeSaleAvailable({ isLaunched: true, isExpired: true, isSoldOut: false })).toBe(
      false,
    );
    expect(computeSaleAvailable({ isLaunched: true, isExpired: false, isSoldOut: true })).toBe(
      false,
    );
  });

  test('a ticket limits seats when its maximum is non-zero (_compute_seats_limited)', () => {
    expect(computeTicketSeatsLimited(30)).toBe(true);
    expect(computeTicketSeatsLimited(0)).toBe(false);
  });
});

describe('computeTicketDisplayName (:148-169)', () => {
  const base = {
    name: 'Classic',
    seatsMax: 30,
    eventIsMultiSlots: false,
    seatsAvailable: 3,
    nameWithSeatsAvailability: true,
  };

  test('without the context the plain name', () => {
    expect(computeTicketDisplayName({ ...base, nameWithSeatsAvailability: false })).toBe('Classic');
  });

  test('no maximum or a multi-slot event keeps the plain name', () => {
    expect(computeTicketDisplayName({ ...base, seatsMax: 0 })).toBe('Classic');
    expect(computeTicketDisplayName({ ...base, eventIsMultiSlots: true })).toBe('Classic');
  });

  test('the availability suffix', () => {
    // Derived from the source; formatLang(digits=0) is the caller's.
    expect(computeTicketDisplayName(base)).toBe('Classic (3 seats remaining)');
    expect(computeTicketDisplayName({ ...base, seatsAvailable: 0 })).toBe('Classic (Sold out)');
    expect(computeTicketDisplayName({ ...base, formattedSeatsAvailable: '1,234' })).toBe(
      'Classic (1,234 seats remaining)',
    );
  });
});

describe('computeCurrentLimitPerOrder (:171-188)', () => {
  test('per ticket, limited by seats available', () => {
    // test_event_slot.py:234-...: availabilities [2, 2, 1] for the three
    // tickets; the limits are 0 so the availability itself bounds the order.
    const limits = computeCurrentLimitPerOrder({
      tickets: [
        { ticketId: 1, limitMaxPerOrder: 0, seatsAvailable: 2 },
        { ticketId: 2, limitMaxPerOrder: 0, seatsAvailable: 2 },
        { ticketId: 3, limitMaxPerOrder: 0, seatsAvailable: 1 },
      ],
      eventMaxTickets: 30,
      eventSlotSeatsAvailable: null,
      eventSeatsLimited: true,
      eventSeatsAvailable: 2,
    });
    expect([...limits]).toEqual([
      [1, 2],
      [2, 2],
      [3, 1],
    ]);
    expect(
      computeCurrentLimitPerOrder({
        tickets: [
          { ticketId: 1, limitMaxPerOrder: 1, seatsAvailable: 2 },
          { ticketId: 2, limitMaxPerOrder: 0, seatsAvailable: null },
          { ticketId: 3, limitMaxPerOrder: 5, seatsAvailable: null },
        ],
        eventMaxTickets: 30,
        eventSlotSeatsAvailable: null,
        eventSeatsLimited: true,
        eventSeatsAvailable: 2,
      }),
    ).toEqual(
      new Map([
        [1, 1],
        [2, 30],
        [3, 5],
      ]),
    );
  });

  test('without tickets the event or slot availability is the limit', () => {
    const noTickets = {
      tickets: [],
      eventMaxTickets: 30,
      eventSeatsLimited: true,
      eventSeatsAvailable: 4,
    };
    expect([...computeCurrentLimitPerOrder({ ...noTickets, eventSlotSeatsAvailable: 0 })]).toEqual([
      [null, 0],
    ]);
    expect([
      ...computeCurrentLimitPerOrder({ ...noTickets, eventSlotSeatsAvailable: null }),
    ]).toEqual([[null, 4]]);
    expect([
      ...computeCurrentLimitPerOrder({
        ...noTickets,
        eventSeatsLimited: false,
        eventSlotSeatsAvailable: null,
      }),
    ]).toEqual([[null, 30]]);
  });
});

describe('default ticket values', () => {
  test('the name follows the event name (:18-23)', () => {
    expect(
      computeDefaultTicketName({ fields: ['name'], currentName: null, eventName: 'Conference' }),
    ).toBe('Registration for Conference');
    expect(
      computeDefaultTicketName({
        fields: ['name'],
        currentName: 'Registration',
        eventName: 'Conference',
      }),
    ).toBe('Registration for Conference');
    expect(
      computeDefaultTicketName({ fields: ['name'], currentName: '', eventName: 'Conference' }),
    ).toBe('Registration for Conference');
    expect(
      computeDefaultTicketName({ fields: ['name'], currentName: 'VIP', eventName: 'Conference' }),
    ).toBe('VIP');
    expect(
      computeDefaultTicketName({ fields: ['name'], currentName: null, eventName: null }),
    ).toBeNull();
    expect(
      computeDefaultTicketName({ fields: [], currentName: null, eventName: 'Conference' }),
    ).toBeNull();
  });

  test('the multiline description is the event display name (:190-194)', () => {
    expect(computeTicketMultilineDescription('Conference 2025')).toBe('Conference 2025');
  });
});
