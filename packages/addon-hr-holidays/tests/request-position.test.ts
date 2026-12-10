import { describe, expect, test } from 'bun:test';

import {
  computeRequestDateHourFrom,
  computeRequestDateHours,
  computeRequestDateHourTo,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_request_date_hour_from :439-446, _compute_request_date_hour_to :448-455,
//   _get_request_date_hours :463-490.
// Odoo cases: addons/hr_holidays/tests/test_leave_requests.py:3025-3090
// (test_position, test_position_is_unset_without_request_dates,
// test_the_same_wall_clock_looks_the_same_everywhere,
// test_position_follows_the_timezone_of_the_reader).
// Wall clocks follow the tests' convention: a naive datetime read in the reader tz.

const monday = '2030-09-02';
const tuesday = '2030-09-03';

const base = {
  requestUnit: 'day' as const,
  requestDateFrom: monday,
  requestDateTo: monday,
  requestDateFromPeriod: null,
  requestDateToPeriod: null,
  dateFrom: null,
  dateTo: null,
  tz: 'Europe/Brussels',
  readerTz: 'Europe/Brussels',
};

describe('computeRequestDateHours (_get_request_date_hours, :463-490)', () => {
  test('in days, a request spans whole days (test_position, "in days, spans whole days")', () => {
    // start = Monday 00:00, stop = Tuesday 00:00 + 24h = Wednesday 00:00.
    expect(computeRequestDateHours({ ...base, requestDateTo: tuesday })).toEqual({
      from: new Date('2030-09-01T22:00:00Z'),
      to: new Date('2030-09-03T22:00:00Z'),
    });
  });

  test('half days, a full day is am to pm (test_position)', () => {
    // start = Monday 00:00; stop = Monday 00:00 + 24h (pm end).
    expect(
      computeRequestDateHours({
        ...base,
        requestUnit: 'half_day',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
      }),
    ).toEqual({
      from: new Date('2030-09-01T22:00:00Z'),
      to: new Date('2030-09-02T22:00:00Z'),
    });
  });

  test('half days, a morning is am to am (test_position)', () => {
    expect(
      computeRequestDateHours({
        ...base,
        requestUnit: 'half_day',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'am',
      }),
    ).toEqual({
      from: new Date('2030-09-01T22:00:00Z'),
      to: new Date('2030-09-02T10:00:00Z'),
    });
  });

  test('half days, an afternoon to a morning (test_position)', () => {
    // start = Monday 12:00, stop = Tuesday 12:00.
    expect(
      computeRequestDateHours({
        ...base,
        requestUnit: 'half_day',
        requestDateTo: tuesday,
        requestDateFromPeriod: 'pm',
        requestDateToPeriod: 'am',
      }),
    ).toEqual({
      from: new Date('2030-09-02T10:00:00Z'),
      to: new Date('2030-09-03T10:00:00Z'),
    });
  });

  test('in hours, the pair carries its hours (:476-481)', () => {
    // Monday 09:00 in Brussels is 07:00 UTC; the reader is in the same tz.
    expect(
      computeRequestDateHours({
        ...base,
        requestUnit: 'hour',
        dateFrom: new Date('2030-09-02T07:00:00Z'),
        dateTo: new Date('2030-09-02T11:00:00Z'),
      }),
    ).toEqual({
      from: new Date('2030-09-02T07:00:00Z'),
      to: new Date('2030-09-02T11:00:00Z'),
    });
  });

  test('without request dates the day bounds are unset (test_position_is_unset_without_request_dates)', () => {
    expect(
      computeRequestDateHours({ ...base, requestDateFrom: null, requestDateTo: null }),
    ).toEqual({ from: null, to: null });
    expect(
      computeRequestDateHourFrom({ ...base, requestDateFrom: null, requestDateTo: null }),
    ).toBeNull();
    expect(
      computeRequestDateHourTo({ ...base, requestDateFrom: null, requestDateTo: null }),
    ).toBeNull();
  });

  test('the same wall clock looks the same everywhere (test_the_same_wall_clock_looks_the_same_everywhere)', () => {
    // A leave at 09:00 Tokyo (00:00 UTC) and one at 09:00 Brussels (07:00 UTC)
    // are drawn at the same position by a Brussels reader.
    const tokyo = computeRequestDateHours({
      ...base,
      requestUnit: 'hour',
      tz: 'Asia/Tokyo',
      dateFrom: new Date('2030-09-02T00:00:00Z'),
      dateTo: new Date('2030-09-02T04:00:00Z'),
    });
    const brussels = computeRequestDateHours({
      ...base,
      requestUnit: 'hour',
      dateFrom: new Date('2030-09-02T07:00:00Z'),
      dateTo: new Date('2030-09-02T11:00:00Z'),
    });
    expect(tokyo).toEqual(brussels);
    expect(tokyo.from).toEqual(new Date('2030-09-02T07:00:00Z'));
  });

  test('the position follows the timezone of the reader (test_position_follows_the_timezone_of_the_reader)', () => {
    // A half day read by a Tokyo reader: Monday 00:00 Tokyo = Sunday 15:00 UTC.
    const input = {
      ...base,
      requestUnit: 'half_day' as const,
      requestDateFromPeriod: 'am' as const,
      requestDateToPeriod: 'pm' as const,
      readerTz: 'Asia/Tokyo',
    };
    expect(computeRequestDateHourFrom(input)).toEqual(new Date('2030-09-01T15:00:00Z'));
    expect(computeRequestDateHourTo(input)).toEqual(new Date('2030-09-02T15:00:00Z'));
    // The same request read in Brussels keeps its wall clock, a different instant.
    expect(computeRequestDateHourFrom(input)).not.toEqual(
      computeRequestDateHourFrom({ ...input, readerTz: 'Europe/Brussels' }),
    );
  });
});
