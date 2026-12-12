import { describe, expect, test } from 'bun:test';

import type { RecurrenceNameInput, WeekdayKey } from '../index';
import { computeIsAllDay, computeRecurrenceName, computeWeekDays } from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_recurrence.py
//   get_recurrence_name :187-196, _get_daily_recurrence_name :137-143,
//   _get_weekly_recurrence_name :144-160, _get_monthly_recurrence_name :161-179,
//   _get_yearly_recurrence_name :180-186, _get_week_days :567-582,
//   _is_allday :584-588.
// Odoo cases: odoo-old/addons/calendar/tests/test_recurrence_rule.py
//   TestRecurrenceRule :41-215.

const NO_WEEKDAYS: Record<WeekdayKey, boolean> = {
  mon: false,
  tue: false,
  wed: false,
  thu: false,
  fri: false,
  sat: false,
  sun: false,
};

const BASE: RecurrenceNameInput = {
  rruleType: 'daily',
  interval: 1,
  endType: null,
  count: 1,
  until: null,
  weekdays: NO_WEEKDAYS,
  monthBy: 'date',
  day: 1,
  weekday: null,
  byday: null,
};

function name(overrides: Partial<RecurrenceNameInput>): string | null {
  return computeRecurrenceName({ ...BASE, ...overrides });
}

describe('computeRecurrenceName daily', () => {
  // test_daily_count :43, test_daily_until :53, test_daily_none :63
  test('count', () => {
    expect(name({ rruleType: 'daily', interval: 2, endType: 'count', count: 3 })).toBe(
      'Every 2 Days for 3 events',
    );
  });
  test('end date', () => {
    expect(
      name({ rruleType: 'daily', interval: 2, endType: 'end_date', until: '2024-11-15' }),
    ).toBe('Every 2 Days until 2024-11-15');
  });
  test('forever', () => {
    expect(name({ rruleType: 'daily', interval: 2, endType: null })).toBe('Every 2 Days');
  });
});

describe('computeRecurrenceName weekly', () => {
  // test_weekly_count :72, test_weekly_until :85, test_weekly_none :98
  const tuesdayWednesday = { ...NO_WEEKDAYS, tue: true, wed: true };
  test('count', () => {
    expect(
      name({
        rruleType: 'weekly',
        weekdays: tuesdayWednesday,
        interval: 2,
        endType: 'count',
        count: 3,
      }),
    ).toBe('Every 2 Weeks on Tuesday, Wednesday for 3 events');
  });
  test('end date', () => {
    expect(
      name({
        rruleType: 'weekly',
        weekdays: tuesdayWednesday,
        interval: 2,
        endType: 'end_date',
        until: '2024-11-15',
      }),
    ).toBe('Every 2 Weeks on Tuesday, Wednesday until 2024-11-15');
  });
  test('forever', () => {
    expect(
      name({ rruleType: 'weekly', weekdays: tuesdayWednesday, interval: 2, endType: null }),
    ).toBe('Every 2 Weeks on Tuesday, Wednesday');
  });
  test('days come Monday first and follow the translated labels', () => {
    // _get_week_days :567-582 iterates mon..sun; labels are _description_selection.
    expect(
      name({
        rruleType: 'weekly',
        weekdays: { ...NO_WEEKDAYS, sun: true, mon: true },
        interval: 1,
        endType: null,
        weekdayLabels: { MON: 'Lundi', SUN: 'Dimanche' },
      }),
    ).toBe('Every 1 Weeks on Lundi, Dimanche');
  });
});

describe('computeRecurrenceName monthly', () => {
  // test_monthly_count_by_day :110, test_monthly_until_by_day :123,
  // test_monthly_none_by_day :136
  const byDay = {
    rruleType: 'monthly' as const,
    interval: 2,
    monthBy: 'day' as const,
    byday: '1',
    weekday: 'MON' as const,
  };
  test('count by day', () => {
    expect(name({ ...byDay, endType: 'count', count: 3 })).toBe(
      'Every 2 Months on the First Monday for 3 events',
    );
  });
  test('end date by day', () => {
    expect(name({ ...byDay, endType: 'end_date', until: '2024-11-15' })).toBe(
      'Every 2 Months on the First Monday until 2024-11-15',
    );
  });
  test('forever by day', () => {
    expect(name({ ...byDay, endType: null })).toBe('Every 2 Months on the First Monday');
  });

  // test_monthly_count_by_date :148, test_monthly_until_by_date :161,
  // test_monthly_none_by_date :174
  const byDate = { rruleType: 'monthly' as const, interval: 2, monthBy: 'date' as const, day: 27 };
  test('count by date', () => {
    expect(name({ ...byDate, endType: 'count', count: 3 })).toBe(
      'Every 2 Months day 27 for 3 events',
    );
  });
  test('end date by date', () => {
    expect(name({ ...byDate, endType: 'end_date', until: '2024-11-15' })).toBe(
      'Every 2 Months day 27 until 2024-11-15',
    );
  });
  test('forever by date', () => {
    expect(name({ ...byDate, endType: null })).toBe('Every 2 Months day 27');
  });
});

describe('computeRecurrenceName yearly', () => {
  // test_yearly_count :186, test_yearly_until :196, test_yearly_none :206
  test('count', () => {
    expect(name({ rruleType: 'yearly', interval: 2, endType: 'count', count: 3 })).toBe(
      'Every 2 Years for 3 events',
    );
  });
  test('end date', () => {
    expect(
      name({ rruleType: 'yearly', interval: 2, endType: 'end_date', until: '2024-11-15' }),
    ).toBe('Every 2 Years until 2024-11-15');
  });
  test('forever', () => {
    expect(name({ rruleType: 'yearly', interval: 2, endType: null })).toBe('Every 2 Years');
  });
});

describe('computeRecurrenceName without a rule type', () => {
  test('returns null like get_recurrence_name falling through :187-196', () => {
    expect(name({ rruleType: null })).toBeNull();
  });
});

describe('computeWeekDays', () => {
  // _get_week_days :567-582 returns dateutil weekdays in mon..sun order.
  test('selected days in Monday-first order', () => {
    expect(computeWeekDays({ ...NO_WEEKDAYS, wed: true, mon: true })).toEqual(['MO', 'WE']);
  });
  test('no selected day is an empty tuple', () => {
    expect(computeWeekDays(NO_WEEKDAYS)).toEqual([]);
  });
});

describe('computeIsAllDay', () => {
  // _is_allday :584-588: +1 per all-day event, -1 otherwise, >= 0 wins.
  test('an all-day majority is all-day', () => {
    expect(computeIsAllDay([{ allday: true }, { allday: true }, { allday: false }])).toBe(true);
  });
  test('a tie counts as all-day', () => {
    expect(computeIsAllDay([{ allday: true }, { allday: false }])).toBe(true);
  });
  test('a timed majority is not all-day', () => {
    expect(computeIsAllDay([{ allday: false }, { allday: false }, { allday: true }])).toBe(false);
  });
  test('no event scores zero, which Odoo treats as all-day', () => {
    expect(computeIsAllDay([])).toBe(true);
  });
});
