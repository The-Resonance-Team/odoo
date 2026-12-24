import { describe, expect, test } from 'bun:test';

import { computeIsOngoing } from '@odoo/addon-event';

import { computeIsInOpeningHours, floatToTime } from '../index';
import type { OpeningHoursInput } from '../index';

// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py
// (pinned 67611077d3ee) _compute_is_in_opening_hours :125-152.
// Odoo test: odoo-old/addons/website_event_exhibitor/tests/
// test_sponsor_internals.py test_event_date_computation :14-55, whose event
// runs 2020-07-05 07:00 UTC to 2020-07-07 13:00 UTC in Europe/Brussels
// (website_event/tests/common.py:76-86).

const dateBegin = new Date('2020-07-05T07:00:00Z');
const dateEnd = new Date('2020-07-07T13:00:00Z');
const dateTz = 'Europe/Brussels';

function sponsorOpen(now: Date, hourFrom: number | null = 8, hourTo: number | null = 18): boolean {
  return computeIsInOpeningHours({
    isOngoing: computeIsOngoing({ dateBegin, dateEnd, now }),
    hourFrom,
    hourTo,
    dateBegin,
    dateEnd,
    dateTz,
    now,
  });
}

describe('computeIsInOpeningHours (:125-152)', () => {
  test('the event is ongoing at the reference now', () => {
    // test_sponsor_internals.py:17-22, frozen at 2020-07-06 10:00 UTC.
    const now = new Date('2020-07-06T10:00:00Z');
    expect(computeIsOngoing({ dateBegin, dateEnd, now })).toBe(true);
    expect(sponsorOpen(now)).toBe(true);
  });

  test('opening hours are read in the event timezone, not UTC', () => {
    // :24-50. Brussels is UTC+2 in July: 07:00 UTC is 09:00 local.
    expect(sponsorOpen(new Date('2020-07-06T07:00:00Z'))).toBe(true);
    // At hour_from: 06:00 UTC is 08:00 local.
    expect(sponsorOpen(new Date('2020-07-06T06:00:00Z'))).toBe(true);
    // Started but not opened: 05:59:59 UTC is 07:59:59 local.
    expect(sponsorOpen(new Date('2020-07-06T05:59:59Z'))).toBe(false);
    // Evening event is not in opening hours: 18:00 UTC is 20:00 local.
    expect(sponsorOpen(new Date('2020-07-06T18:00:00Z'))).toBe(false);
  });

  test('the event bounds also bound the opening window', () => {
    // :52-64. The first day begins later (09:00 local) and the last ends sooner.
    const firstDay = new Date('2020-07-05T06:30:00Z');
    expect(computeIsOngoing({ dateBegin, dateEnd, now: firstDay })).toBe(false);
    expect(sponsorOpen(firstDay)).toBe(false);

    const afterEnd = new Date('2020-07-07T13:00:01Z');
    expect(computeIsOngoing({ dateBegin, dateEnd, now: afterEnd })).toBe(false);
    expect(sponsorOpen(afterEnd)).toBe(false);
  });

  test('hour_from 0 is midnight, not a missing value', () => {
    // :66-78.
    expect(sponsorOpen(new Date('2020-07-06T15:00:01Z'), 0, 18)).toBe(true);
    expect(sponsorOpen(new Date('2020-07-06T19:00:01Z'), 0, 18)).toBe(false);
  });

  test('hour_to 0 closes at midnight the next day', () => {
    // :80-92. 11:00 local is inside 10:00-24:00, 07:00 local is before it.
    expect(sponsorOpen(new Date('2020-07-06T09:00:01Z'), 10, 0)).toBe(true);
    expect(sponsorOpen(new Date('2020-07-06T05:00:01Z'), 10, 0)).toBe(false);
  });

  test('a closed event is never open, and missing hours mean all day', () => {
    const before: OpeningHoursInput = {
      isOngoing: false,
      hourFrom: null,
      hourTo: null,
      dateBegin,
      dateEnd,
      dateTz,
      now: new Date('2020-07-06T10:00:00Z'),
    };
    expect(computeIsInOpeningHours(before)).toBe(false);
    expect(computeIsInOpeningHours({ ...before, isOngoing: true })).toBe(true);
  });
});

describe('floatToTime (odoo/tools/date_utils.py:77-90)', () => {
  test('whole and fractional hours', () => {
    expect(floatToTime(8)).toEqual({ hour: 8, minute: 0, second: 0, millisecond: 0 });
    expect(floatToTime(8.5)).toEqual({ hour: 8, minute: 30, second: 0, millisecond: 0 });
  });

  test('rounded minutes carry into the hour', () => {
    expect(floatToTime(16.9959)).toEqual({ hour: 17, minute: 0, second: 0, millisecond: 0 });
  });

  test('24 hours is time.max', () => {
    expect(floatToTime(24)).toEqual({ hour: 23, minute: 59, second: 59, millisecond: 999 });
  });
});
