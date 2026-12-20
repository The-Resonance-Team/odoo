import { describe, expect, test } from 'bun:test';

import {
  formatDuration,
  formatOpeningHours,
  formatPickupLocationValues,
  getExceptionalClosingDates,
  getPickupNextOpenDate,
  localDateInTimeZone,
  preparePickupAvailabilityData,
  resolvePickupCoordinates,
  selectOpeningHoursTimeZone,
} from '@odoo/addon-website-sale-collect';

describe('format_duration (odoo/tools/misc.py:1627-1638)', () => {
  test('integral and fractional hours', () => {
    expect(formatDuration(8)).toBe('08:00');
    expect(formatDuration(8.5)).toBe('08:30');
    expect(formatDuration(12.25)).toBe('12:15');
  });

  test('minutes rounding to 60 carry into the hour', () => {
    expect(formatDuration(23.999)).toBe('24:00');
  });

  test('a negative span keeps its sign', () => {
    expect(formatDuration(-1.5)).toBe('-01:30');
  });
});

describe('_format_opening_hours (stock_warehouse.py:78-90)', () => {
  test('the Odoo test: every day, with the attendance periods of day 0', () => {
    expect(
      formatOpeningHours([
        { dayOfWeek: '0', hourFrom: 8, hourTo: 12 },
        { dayOfWeek: '0', hourFrom: 13, hourTo: 17 },
      ]),
    ).toEqual({
      '0': ['08:00 - 12:00', '13:00 - 17:00'],
      '1': [],
      '2': [],
      '3': [],
      '4': [],
      '5': [],
      '6': [],
    });
  });

  test('an invalid day is refused', () => {
    expect(() => formatOpeningHours([{ dayOfWeek: '7', hourFrom: 8, hourTo: 9 }])).toThrow(
      'invalid day of week: 7',
    );
  });
});

describe('opening hours timezone (stock_warehouse.py:71)', () => {
  test('company, env company, then UTC', () => {
    expect(selectOpeningHoursTimeZone('Europe/Brussels', 'Asia/Tokyo')).toBe('Europe/Brussels');
    expect(selectOpeningHoursTimeZone(false, 'Asia/Tokyo')).toBe('Asia/Tokyo');
    expect(selectOpeningHoursTimeZone(null, false)).toBe('UTC');
  });

  test('a calendar date in a timezone', () => {
    const instant = new Date('2026-01-01T23:30:00Z');
    expect(localDateInTimeZone(instant, 'UTC')).toBe('2026-01-01');
    expect(localDateInTimeZone(instant, 'Asia/Ho_Chi_Minh')).toBe('2026-01-02');
    expect(localDateInTimeZone(instant, 'America/New_York')).toBe('2026-01-01');
  });
});

describe('_get_pickup_next_open_date (stock_warehouse.py:92-118)', () => {
  const now = new Date('2026-01-05T10:00:00Z');
  const tomorrow = new Date('2026-01-06T09:00:00Z');

  test('the earliest working date at or after the first estimate is chosen', () => {
    expect(
      getPickupNextOpenDate({
        now,
        workIntervals: [{ start: tomorrow }],
        workingDates: ['2026-01-05', '2026-01-06', '2026-01-07'],
        estimatedDates: ['2026-01-06'],
      }),
    ).toBe('2026-01-06');
  });

  test('a working date that is also an estimate is preferred', () => {
    expect(
      getPickupNextOpenDate({
        now,
        workIntervals: [{ start: tomorrow }],
        workingDates: ['2026-01-06', '2026-01-08'],
        estimatedDates: ['2026-01-07', '2026-01-08'],
      }),
    ).toBe('2026-01-08');
  });

  test('no working date after the estimate gives none', () => {
    expect(
      getPickupNextOpenDate({
        now,
        workIntervals: [{ start: tomorrow }],
        workingDates: ['2026-01-05'],
        estimatedDates: ['2026-01-06'],
      }),
    ).toBe('');
  });

  test('without estimates, an open store has no next date', () => {
    expect(
      getPickupNextOpenDate({
        now,
        workIntervals: [{ start: new Date('2026-01-05T09:00:00Z') }],
        workingDates: ['2026-01-05'],
      }),
    ).toBe('');
  });

  test('without estimates, a closed store returns its first working date', () => {
    expect(
      getPickupNextOpenDate({
        now,
        workIntervals: [{ start: tomorrow }],
        workingDates: ['2026-01-06'],
      }),
    ).toBe('2026-01-06');
  });

  test('no working date gives none', () => {
    expect(getPickupNextOpenDate({ now, workIntervals: [], workingDates: [] })).toBe('');
  });
});

describe('_get_exceptional_closing_dates (stock_warehouse.py:120-143)', () => {
  const now = new Date('2026-01-01T00:00:00Z');

  test('absences overlapping the next 60 days, sorted by start', () => {
    const leaves = [
      {
        dateFrom: new Date('2026-02-01T10:00:00Z'),
        dateTo: new Date('2026-02-03T10:00:00Z'),
        countAs: 'absence',
      },
      {
        dateFrom: new Date('2026-01-10T10:00:00Z'),
        dateTo: new Date('2026-01-10T12:00:00Z'),
        countAs: 'absence',
      },
      {
        dateFrom: new Date('2026-01-05T10:00:00Z'),
        dateTo: new Date('2026-01-06T10:00:00Z'),
        countAs: 'other',
      },
      {
        dateFrom: new Date('2026-03-10T10:00:00Z'),
        dateTo: new Date('2026-03-11T10:00:00Z'),
        countAs: 'absence',
      },
      {
        dateFrom: new Date('2025-12-30T10:00:00Z'),
        dateTo: new Date('2025-12-31T10:00:00Z'),
        countAs: 'absence',
      },
    ];
    expect(getExceptionalClosingDates({ leaves, now, timeZone: 'UTC' })).toEqual([
      { date_from: '2026-01-10', date_to: '2026-01-10' },
      { date_from: '2026-02-01', date_to: '2026-02-03' },
    ]);
  });

  test('dates are converted to the opening hours timezone', () => {
    expect(
      getExceptionalClosingDates({
        leaves: [
          {
            dateFrom: new Date('2026-02-01T20:00:00Z'),
            dateTo: new Date('2026-02-03T10:00:00Z'),
            countAs: 'absence',
          },
        ],
        now,
        timeZone: 'Asia/Ho_Chi_Minh',
      }),
    ).toEqual([{ date_from: '2026-02-02', date_to: '2026-02-03' }]);
  });
});

describe('_prepare_pickup_availability_data (stock_warehouse.py:54-76)', () => {
  const now = new Date('2026-01-05T10:00:00Z');

  test('without opening hours every field is empty', () => {
    expect(
      preparePickupAvailabilityData({
        hasOpeningHours: false,
        attendances: [],
        closingLeaves: [],
        now,
        workIntervals: [],
        workingDates: [],
      }),
    ).toEqual({ opening_hours: {}, next_open_date: '', closing_dates: [] });
  });

  test('with opening hours the formatted data is merged', () => {
    expect(
      preparePickupAvailabilityData({
        hasOpeningHours: true,
        openingHoursCompanyTimeZone: 'UTC',
        envCompanyTimeZone: 'Asia/Tokyo',
        attendances: [{ dayOfWeek: '0', hourFrom: 8, hourTo: 12 }],
        closingLeaves: [],
        now,
        workIntervals: [{ start: new Date('2026-01-05T09:00:00Z') }],
        workingDates: ['2026-01-05'],
      }),
    ).toEqual({
      opening_hours: {
        '0': ['08:00 - 12:00'],
        '1': [],
        '2': [],
        '3': [],
        '4': [],
        '5': [],
        '6': [],
      },
      next_open_date: '',
      closing_dates: [],
    });
  });
});

describe('_prepare_pickup_location_data (stock_warehouse.py:19-51)', () => {
  test('missing coordinates are geolocated', () => {
    expect(
      resolvePickupCoordinates({ latitude: 0, longitude: 0 }, () => ({
        latitude: 1,
        longitude: 2,
      })),
    ).toEqual({ latitude: 1, longitude: 2, geolocated: true, invalidated: false });
  });

  test('a failed geolocation flags invalid coordinates', () => {
    expect(
      resolvePickupCoordinates({ latitude: 0, longitude: 0 }, () => ({
        latitude: 0,
        longitude: 0,
      })),
    ).toEqual({ latitude: 1000, longitude: 1000, geolocated: true, invalidated: true });
  });

  test('a coordinate on one axis only is kept and not geolocated', () => {
    const geoLocalize = () => {
      throw new Error('must not be called');
    };
    expect(resolvePickupCoordinates({ latitude: 0, longitude: 1 }, geoLocalize)).toEqual({
      latitude: 0,
      longitude: 1,
      geolocated: false,
      invalidated: false,
    });
    expect(resolvePickupCoordinates({ latitude: 1000, longitude: 1000 }, geoLocalize)).toEqual({
      latitude: 1000,
      longitude: 1000,
      geolocated: false,
      invalidated: false,
    });
  });

  test('the address is formatted with Odoo fallbacks', () => {
    expect(
      formatPickupLocationValues(5, {
        name: 'Shop 1',
        street: false,
        city: 'Scranton',
        stateCode: false,
        zip: false,
        countryCode: 'US',
        latitude: 1,
        longitude: 2,
      }),
    ).toEqual({
      id: 5,
      name: 'Shop 1',
      street: '',
      city: 'Scranton',
      state: '',
      zip_code: '',
      country_code: 'US',
      latitude: 1,
      longitude: 2,
    });
  });

  test('an absent partner gives no values', () => {
    expect(formatPickupLocationValues(5, null)).toBeNull();
  });
});
