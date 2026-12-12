import { describe, expect, test } from 'bun:test';

import { computeSlotDatetimes, computeSlotDisplayName } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_slot.py (pinned
// 67611077d3ee)
//   _compute_datetimes    :72-80
//   _compute_display_name :82-104
// Odoo cases: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule_on_slot :614-724 (2021-03-23 08-18 Brussels is 07-17 UTC)
// and odoo-old/addons/event/tests/test_event_slot.py:14-57 (slot 2025-04-21 9-12)

const dt = (iso: string): Date => new Date(iso);

describe('computeSlotDatetimes (_compute_datetimes, :72-80)', () => {
  test('the slot hours are read in the event timezone and stored in UTC', () => {
    // test_event_mail_schedule_on_slot:655-665, Europe/Brussels in winter (CET).
    expect(
      computeSlotDatetimes({
        date: dt('2021-03-23T00:00:00Z'),
        startHour: 8,
        endHour: 18,
        timeZone: 'Europe/Brussels',
      }),
    ).toEqual({
      startDatetime: dt('2021-03-23T07:00:00Z'),
      endDatetime: dt('2021-03-23T17:00:00Z'),
    });
  });

  test('summer time shifts by two hours', () => {
    // test_event_slot.py setup, Europe/Brussels in April (CEST).
    expect(
      computeSlotDatetimes({
        date: dt('2025-04-21T00:00:00Z'),
        startHour: 9,
        endHour: 12,
        timeZone: 'Europe/Brussels',
      }),
    ).toEqual({
      startDatetime: dt('2025-04-21T07:00:00Z'),
      endDatetime: dt('2025-04-21T10:00:00Z'),
    });
  });

  test('a fractional hour becomes minutes (float_to_time)', () => {
    expect(
      computeSlotDatetimes({
        date: dt('2025-04-21T00:00:00Z'),
        startHour: 9.5,
        endHour: 23.99,
        timeZone: 'UTC',
      }),
    ).toEqual({
      startDatetime: dt('2025-04-21T09:30:00Z'),
      endDatetime: dt('2025-04-21T23:59:00Z'),
    });
  });

  test('a UTC timezone keeps the wall clock', () => {
    expect(
      computeSlotDatetimes({
        date: dt('2025-04-21T00:00:00Z'),
        startHour: 9,
        endHour: 12,
        timeZone: 'UTC',
      }),
    ).toEqual({
      startDatetime: dt('2025-04-21T09:00:00Z'),
      endDatetime: dt('2025-04-21T12:00:00Z'),
    });
  });

  test('DST edges follow zoneinfo fold=0', () => {
    // Derived: the spring-forward 02:30 does not exist and keeps the offset
    // before the gap (01:30 UTC); the fall-back 02:30 is ambiguous and keeps
    // its first occurrence (00:30 UTC).
    expect(
      computeSlotDatetimes({
        date: dt('2025-03-30T00:00:00Z'),
        startHour: 2.5,
        endHour: 3.5,
        timeZone: 'Europe/Brussels',
      }).startDatetime,
    ).toEqual(dt('2025-03-30T01:30:00Z'));
    expect(
      computeSlotDatetimes({
        date: dt('2025-10-26T00:00:00Z'),
        startHour: 2.5,
        endHour: 3.5,
        timeZone: 'Europe/Brussels',
      }).startDatetime,
    ).toEqual(dt('2025-10-26T00:30:00Z'));
  });
});

describe('computeSlotDisplayName (:82-104)', () => {
  const base = {
    formattedDate: 'Apr 21, 2025',
    formattedStart: '9:00 AM',
    formattedEnd: '12:00 PM',
    nameWithSeatsAvailability: true,
    eventSeatsLimited: true,
    eventIsMultiSlots: false,
    seatsAvailable: 4,
  };

  test('the date and time range', () => {
    expect(computeSlotDisplayName({ ...base, nameWithSeatsAvailability: false })).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM',
    );
  });

  test('the availability suffix only for a limited single-slot event', () => {
    // Derived from the source; the date and time formats are the caller's.
    expect(computeSlotDisplayName(base)).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM (4 seats remaining)',
    );
    expect(computeSlotDisplayName({ ...base, seatsAvailable: 0 })).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM (Sold out)',
    );
    expect(computeSlotDisplayName({ ...base, eventSeatsLimited: false })).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM',
    );
    expect(computeSlotDisplayName({ ...base, eventIsMultiSlots: true })).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM',
    );
    expect(computeSlotDisplayName({ ...base, formattedSeatsAvailable: '1,234' })).toBe(
      'Apr 21, 2025, 9:00 AM - 12:00 PM (1,234 seats remaining)',
    );
  });
});
