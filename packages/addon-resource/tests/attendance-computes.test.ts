import { describe, expect, test } from 'bun:test';

import {
  MAX_DATE,
  computeDayPeriod,
  computeDayofweek,
  computeDurationBased,
  computeDurationHours,
  computeHours,
  computeRecurrencyUntil,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar_attendance.py
// (pinned 67611077d3ee): _compute_duration_based :300-303,
// _compute_day_period :305-316, _compute_dayofweek :318-324,
// _compute_duration_hours :326-330, _compute_hours :332-336,
// _compute_recurrency_until :338-350.

function utc(year: number, month: number, day: number): Date {
  const value = new Date(0);
  value.setUTCFullYear(year, month - 1, day);
  value.setUTCHours(0, 0, 0, 0);
  return value;
}

describe('computeDurationBased (_compute_duration_based, :300-303)', () => {
  test('no from and no to hour is duration based', () => {
    expect(computeDurationBased(0, 0)).toBe(true);
  });

  test('any hour makes it time based', () => {
    expect(computeDurationBased(8, 16)).toBe(false);
    expect(computeDurationBased(0, 16)).toBe(false);
    expect(computeDurationBased(8, 0)).toBe(false);
  });
});

describe('computeDayPeriod (_compute_day_period, :305-316)', () => {
  const base = { calendarHoursPerDay: 8, durationBased: false };

  test('a duration above three quarters of the day is a full day', () => {
    expect(computeDayPeriod({ ...base, durationHours: 8, hourFrom: 8, hourTo: 16 })).toBe(
      'full_day',
    );
    expect(computeDayPeriod({ ...base, durationHours: 6.1, hourFrom: 8, hourTo: 16 })).toBe(
      'full_day',
    );
  });

  test('a morning line', () => {
    // :313: 12 - 8 > 12 - 12, so the start side is farther from noon.
    expect(computeDayPeriod({ ...base, durationHours: 4, hourFrom: 8, hourTo: 12 })).toBe(
      'morning',
    );
  });

  test('a line starting after noon is an afternoon', () => {
    // :311: hour_from > 12.
    expect(computeDayPeriod({ ...base, durationHours: 4, hourFrom: 13, hourTo: 17 })).toBe(
      'afternoon',
    );
  });

  test('a line closer to noon at its end is an afternoon', () => {
    // :311: 12 - 10 <= 14 - 12.
    expect(computeDayPeriod({ ...base, durationHours: 4, hourFrom: 10, hourTo: 14 })).toBe(
      'afternoon',
    );
  });

  test('a line closer to noon at its start stays morning', () => {
    expect(computeDayPeriod({ ...base, durationHours: 6, hourFrom: 8, hourTo: 14 })).toBe(
      'morning',
    );
  });

  test('duration based and hourless lines', () => {
    // :308-309 and :315-316.
    expect(
      computeDayPeriod({ ...base, durationHours: 0, hourFrom: 0, hourTo: 0, durationBased: true }),
    ).toBe('full_day');
    expect(computeDayPeriod({ ...base, durationHours: 2, hourFrom: 0, hourTo: 0 })).toBe('morning');
  });
});

describe('computeDayofweek (_compute_dayofweek, :318-324)', () => {
  test('a dated line follows its date', () => {
    // Odoo test_dayofweek_compute (:81-101): date(1, 1, 5) is a Friday -> '4',
    // date(1, 1, 3) a Wednesday -> '2'.
    expect(computeDayofweek(utc(1, 1, 5), null)).toBe('4');
    expect(computeDayofweek(utc(1, 1, 3), null)).toBe('2');
  });

  test('an undated line keeps its value or defaults to Monday', () => {
    // Same test: a manually set dayofweek is kept; the default is '0'.
    expect(computeDayofweek(null, '1')).toBe('1');
    expect(computeDayofweek(null, null)).toBe('0');
  });
});

describe('computeDurationHours (_compute_duration_hours, :326-330)', () => {
  test('time based lines subtract their hours', () => {
    expect(computeDurationHours({ durationBased: false, hourFrom: 8, hourTo: 17 })).toBe(9);
    expect(computeDurationHours({ durationBased: false, hourFrom: 8, hourTo: 8 })).toBe(0);
  });

  test('an inverted range is clamped to zero', () => {
    // :329: max(0, hour_to - hour_from).
    expect(computeDurationHours({ durationBased: false, hourFrom: 17, hourTo: 8 })).toBe(0);
  });

  test('a duration based line is left unchanged', () => {
    // :328: the assignment only happens in the not-duration-based branch.
    expect(computeDurationHours({ durationBased: true, hourFrom: 8, hourTo: 17 })).toBeUndefined();
  });
});

describe('computeHours (_compute_hours, :332-336)', () => {
  test('a duration based line resets its hours', () => {
    expect(computeHours(true)).toEqual({ hourFrom: 0, hourTo: 0 });
  });

  test('a time based line is left unchanged', () => {
    expect(computeHours(false)).toBeUndefined();
  });
});

describe('computeRecurrencyUntil (_compute_recurrency_until, :338-350)', () => {
  const today = utc(2026, 12, 10);

  test('a non-recurring line takes its date', () => {
    // :341-342: attendance.recurrency_until = attendance.date.
    const date = utc(2025, 1, 2);
    expect(
      computeRecurrencyUntil({
        recurrency: false,
        recurrencyEndType: null,
        recurrencyType: null,
        recurrencyInterval: null,
        recurrencyCount: null,
        date,
        currentUntil: null,
        today,
      }),
    ).toBe(date);
  });

  test('a forever recurrence ends on date.max', () => {
    // :349-350.
    expect(
      computeRecurrencyUntil({
        recurrency: true,
        recurrencyEndType: 'forever',
        recurrencyType: 'days',
        recurrencyInterval: 1,
        recurrencyCount: 1,
        date: utc(2025, 1, 2),
        currentUntil: null,
        today,
      }),
    ).toEqual(MAX_DATE);
  });

  test('an occurrences end adds interval times count minus one', () => {
    // :347-348: timedelta(**{type: interval * (count - 1)}).
    expect(
      computeRecurrencyUntil({
        recurrency: true,
        recurrencyEndType: 'times',
        recurrencyType: 'days',
        recurrencyInterval: 2,
        recurrencyCount: 3,
        date: utc(2025, 1, 2),
        currentUntil: null,
        today,
      }),
    ).toEqual(utc(2025, 1, 6));
    expect(
      computeRecurrencyUntil({
        recurrency: true,
        recurrencyEndType: 'times',
        recurrencyType: 'weeks',
        recurrencyInterval: 2,
        recurrencyCount: 3,
        date: utc(2025, 1, 2),
        currentUntil: null,
        today,
      }),
    ).toEqual(utc(2025, 1, 30));
  });

  test('a date end type only resets the date.max sentinel to today', () => {
    // :344-346: case 'date' if recurrency_until == date.max.
    const base = {
      recurrency: true,
      recurrencyEndType: 'date',
      recurrencyType: 'days',
      recurrencyInterval: 1,
      recurrencyCount: 1,
      date: utc(2025, 1, 2),
      today,
    };
    expect(computeRecurrencyUntil({ ...base, currentUntil: MAX_DATE })).toEqual(today);
    expect(computeRecurrencyUntil({ ...base, currentUntil: utc(2025, 6, 1) })).toBeUndefined();
  });

  test('incomplete values are left unchanged', () => {
    // The match has no default branch.
    expect(
      computeRecurrencyUntil({
        recurrency: true,
        recurrencyEndType: 'times',
        recurrencyType: 'days',
        recurrencyInterval: 1,
        recurrencyCount: null,
        date: utc(2025, 1, 2),
        currentUntil: null,
        today,
      }),
    ).toBeUndefined();
    expect(
      computeRecurrencyUntil({
        recurrency: true,
        recurrencyEndType: null,
        recurrencyType: 'days',
        recurrencyInterval: 1,
        recurrencyCount: 1,
        date: utc(2025, 1, 2),
        currentUntil: null,
        today,
      }),
    ).toBeUndefined();
  });
});
