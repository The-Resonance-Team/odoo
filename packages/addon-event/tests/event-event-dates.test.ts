import { describe, expect, test } from 'bun:test';

import {
  computeDateTz,
  computeIsFinished,
  computeIsOngoing,
  computeIsOneDay,
  defaultEventDates,
  getDateRangeStr,
  searchIsFinished,
  searchIsOngoing,
} from '../index';

// Odoo 20 source: odoo-old/addons/event/models/event_event.py (pinned
// 67611077d3ee)
//   default_get               :41-50
//   _compute_is_ongoing       :372-376
//   _search_is_ongoing        :378-382
//   _compute_field_is_one_day :384-392
//   _compute_is_finished      :394-403
//   _search_is_finished       :405-408
//   _compute_date_tz          :410-416
//   _get_date_range_str       :828-844
// Odoo tests: odoo-old/addons/event/tests/test_event_internals.py

const dt = (iso: string): Date => new Date(iso);

describe('defaultEventDates (default_get, :41-50)', () => {
  test('the start is the next half hour and the end one day later', () => {
    // test_event_internals.py:450-468 (test_event_date_timezone) creates an
    // event at the frozen reference_now 2020-01-31 10:00 and expects
    // date_begin == reference_now, date_end == reference_now + 1 day.
    const now = dt('2020-01-31T10:00:00Z');
    expect(defaultEventDates(now)).toEqual({
      dateBegin: dt('2020-01-31T10:00:00Z'),
      dateEnd: dt('2020-02-01T10:00:00Z'),
    });
  });

  test('minutes round up to the next half hour, seconds are dropped', () => {
    // Source-derived (no Odoo test): 08:17 => 08:30 and 08:37 => 09:00.
    expect(defaultEventDates(dt('2020-01-31T08:17:42Z')).dateBegin).toEqual(
      dt('2020-01-31T08:30:00Z'),
    );
    expect(defaultEventDates(dt('2020-01-31T08:37:00Z')).dateBegin).toEqual(
      dt('2020-01-31T09:00:00Z'),
    );
    expect(defaultEventDates(dt('2020-01-31T08:30:10Z')).dateBegin).toEqual(
      dt('2020-01-31T08:30:00Z'),
    );
  });
});

describe('computeIsOngoing and searchIsOngoing (:372-382)', () => {
  // test_event_internals.py:655-683 (test_event_ongoing), frozen at
  // 2020-01-31 10:00.
  const now = dt('2020-01-31T10:00:00Z');

  test('begin <= now < end', () => {
    expect(
      computeIsOngoing({
        dateBegin: dt('2020-01-25T08:00:00Z'),
        dateEnd: dt('2020-02-01T18:00:00Z'),
        now,
      }),
    ).toBe(true);
    expect(
      computeIsOngoing({
        dateBegin: dt('2020-02-01T09:00:00Z'),
        dateEnd: dt('2020-02-01T18:00:00Z'),
        now,
      }),
    ).toBe(false);
    expect(
      computeIsOngoing({
        dateBegin: dt('2020-01-25T08:00:00Z'),
        dateEnd: dt('2020-01-28T08:00:00Z'),
        now,
      }),
    ).toBe(false);
    expect(
      computeIsOngoing({
        dateBegin: dt('2020-01-25T08:00:00Z'),
        dateEnd: dt('2020-02-02T08:00:01Z'),
        now,
      }),
    ).toBe(true);
  });

  test('the search domain only supports the in operator', () => {
    expect(searchIsOngoing('in', now)).toEqual([
      ['date_begin', '<=', now],
      ['date_end', '>', now],
    ]);
    expect(searchIsOngoing('=', now)).toBeNull();
  });
});

describe('computeIsOneDay (:384-392)', () => {
  test('both datetimes are read in the event timezone', () => {
    // test_event_internals.py:450-468: 2020-01-31 14:30 -> 2020-02-01 02:00
    // is 8:30 to 20:00 in Mexico, one day, but two days in Brussels.
    const values = {
      dateBegin: dt('2020-01-31T14:30:00Z'),
      dateEnd: dt('2020-02-01T02:00:00Z'),
    };
    expect(computeIsOneDay({ ...values, dateTz: 'America/Mexico_City' })).toBe(true);
    expect(computeIsOneDay({ ...values, dateTz: 'Europe/Brussels' })).toBe(false);
  });
});

describe('computeIsFinished and searchIsFinished (:394-408)', () => {
  const now = dt('2020-01-31T10:00:00Z');
  test('an event is finished when its end has passed', () => {
    expect(computeIsFinished({ dateEnd: dt('2020-01-31T09:59:59Z'), now })).toBe(true);
    expect(computeIsFinished({ dateEnd: now, now })).toBe(true);
    expect(computeIsFinished({ dateEnd: dt('2020-01-31T10:00:01Z'), now })).toBe(false);
    expect(computeIsFinished({ dateEnd: null, now })).toBe(false);
  });

  test('the search domain only supports the in operator', () => {
    expect(searchIsFinished('in', now)).toEqual([['date_end', '<=', now]]);
    expect(searchIsFinished('not in', now)).toBeNull();
  });
});

describe('computeDateTz (:410-416)', () => {
  // test_event_internals.py:450-468 (user timezone) and :113-176
  // (test_event_configuration_from_type: Europe/Paris from the type).
  test('type timezone, then current, then user, then UTC', () => {
    expect(
      computeDateTz({
        eventTypeDefaultTimezone: 'Europe/Paris',
        dateTz: null,
        userTimezone: 'Europe/Brussels',
      }),
    ).toBe('Europe/Paris');
    expect(
      computeDateTz({
        eventTypeDefaultTimezone: null,
        dateTz: 'Europe/Brussels',
        userTimezone: 'Asia/Tokyo',
      }),
    ).toBe('Europe/Brussels');
    expect(
      computeDateTz({
        eventTypeDefaultTimezone: null,
        dateTz: null,
        userTimezone: 'Asia/Tokyo',
      }),
    ).toBe('Asia/Tokyo');
    expect(
      computeDateTz({
        eventTypeDefaultTimezone: null,
        dateTz: null,
        userTimezone: null,
      }),
    ).toBe('UTC');
  });
});

describe('getDateRangeStr (:828-844)', () => {
  const now = dt('2020-01-31T10:00:00Z');
  const europeBrussels = 'Europe/Brussels';

  test('relative labels follow the Odoo date computation test', () => {
    // test_event_internals.py:387-448 (test_event_date_computation), frozen
    // at 2020-01-31 10:00 and using the manager timezone Europe/Brussels.
    expect(
      getDateRangeStr({ dateBegin: dt('2020-01-31T15:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('today');
    expect(
      getDateRangeStr({ dateBegin: dt('2020-02-01T15:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('tomorrow');
    expect(
      getDateRangeStr({ dateBegin: dt('2020-02-02T06:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('in 2 days');
    expect(
      getDateRangeStr({ dateBegin: dt('2020-02-20T17:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('next month');
    expect(
      getDateRangeStr({ dateBegin: dt('2020-03-01T10:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('on Mar 1, 2020');
  });

  test('next week between one and two weeks', () => {
    // Source-derived: 7 <= diff < 14.
    expect(
      getDateRangeStr({ dateBegin: dt('2020-02-10T10:00:00Z'), dateTz: europeBrussels, now }),
    ).toBe('next week');
  });

  test('the event day is read in the event timezone', () => {
    // test_event_internals.py:424-448: now 2020-06-20 20:00, event
    // 2020-06-27 01:00, America/Los_Angeles: both local days differ by 6.
    expect(
      getDateRangeStr({
        dateBegin: dt('2020-06-27T01:00:00Z'),
        dateTz: 'America/Los_Angeles',
        now: dt('2020-06-20T20:00:00Z'),
      }),
    ).toBe('in 6 days');
    // now 2020-06-20 13:00, event 2020-06-25 20:00, Australia/Sydney.
    expect(
      getDateRangeStr({
        dateBegin: dt('2020-06-25T20:00:00Z'),
        dateTz: 'Australia/Sydney',
        now: dt('2020-06-20T13:00:00Z'),
      }),
    ).toBe('in 6 days');
  });
});
