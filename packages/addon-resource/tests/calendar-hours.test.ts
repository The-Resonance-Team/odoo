import { describe, expect, test } from 'bun:test';

import {
  checkCalendarHours,
  computeDaysPerWeek,
  computeFullTimeRequiredHours,
  computeHoursPerDay,
  computeHoursPerWeek,
  HOURS_PER_DAY_ERROR,
  HOURS_PER_WEEK_ERROR,
} from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar.py
//   _compute_full_time_required_hours :199-207, _compute_days_per_week :222-232,
//   _compute_hours_per_day :234-237, _compute_hours_per_week :239-247,
//   _verify_hours :257-265.
// Odoo cases: addons/resource/tests/test_resource_calendar.py:340-356
// (test_copy_calendar_rates: 5 x 8h -> 40h/week, 5 days, 8h/day; 3 x 6h -> 18h,
// 3 days, 6h/day; a variable 30h/4 days -> 7.5h/day) and :302-334
// (test_reference_calendar_of_other_company: half time 20h against a company
// calendar of 40h, then 32h).

const attendance = (dayofweek: string, durationHours: number, isWorkPeriod = true) => ({
  dayofweek,
  durationHours,
  isWorkPeriod,
});

describe('computeDaysPerWeek (_compute_days_per_week, :222-232)', () => {
  test('a fixed calendar counts the distinct working days', () => {
    // test_copy_calendar_rates :344: five 8h days -> days_per_week 5.
    expect(
      computeDaysPerWeek({
        calendarType: 'fixed',
        attendances: ['0', '1', '2', '3', '4'].map((day) => attendance(day, 8)),
        currentDaysPerWeek: 0,
      }),
    ).toBe(5);
  });

  test('several attendances on one day count once', () => {
    expect(
      computeDaysPerWeek({
        calendarType: 'fixed',
        attendances: [attendance('0', 4), attendance('0', 4), attendance('1', 8)],
        currentDaysPerWeek: 0,
      }),
    ).toBe(2);
  });

  test('non-work attendances are excluded', () => {
    // :231 filters on _is_work_period; hr_work_entry can return false.
    expect(
      computeDaysPerWeek({
        calendarType: 'fixed',
        attendances: [attendance('0', 8), attendance('1', 8, false)],
        currentDaysPerWeek: 0,
      }),
    ).toBe(1);
  });

  test('a non-fixed calendar keeps its current value', () => {
    // :229-230: continue. test_copy_calendar_rates :352-356 (variable, 4 days).
    expect(
      computeDaysPerWeek({
        calendarType: 'variable',
        attendances: [attendance('0', 8)],
        currentDaysPerWeek: 4,
      }),
    ).toBe(4);
  });
});

describe('computeHoursPerWeek (_compute_hours_per_week, :239-247)', () => {
  test('a fixed calendar sums the work durations', () => {
    // test_copy_calendar_rates :344: five 8h days -> 40h.
    expect(
      computeHoursPerWeek({
        calendarType: 'fixed',
        attendances: ['0', '1', '2', '3', '4'].map((day) => attendance(day, 8)),
        currentHoursPerWeek: 0,
      }),
    ).toBe(40);
  });

  test('split attendances are all summed', () => {
    expect(
      computeHoursPerWeek({
        calendarType: 'fixed',
        attendances: [attendance('0', 4), attendance('0', 4), attendance('1', 8)],
        currentHoursPerWeek: 0,
      }),
    ).toBe(16);
  });

  test('non-work attendances are excluded', () => {
    expect(
      computeHoursPerWeek({
        calendarType: 'fixed',
        attendances: [attendance('0', 8), attendance('1', 8, false)],
        currentHoursPerWeek: 0,
      }),
    ).toBe(8);
  });

  test('a non-fixed calendar keeps its current value', () => {
    // :243-245: continue. test_copy_calendar_rates :352-356 (variable 30h).
    expect(
      computeHoursPerWeek({
        calendarType: 'variable',
        attendances: [attendance('0', 8)],
        currentHoursPerWeek: 30,
      }),
    ).toBe(30);
  });
});

describe('computeHoursPerDay (_compute_hours_per_day, :234-237)', () => {
  test('the average of a full week is 8h', () => {
    // test_copy_calendar_rates :344: 40h / 5 days.
    expect(computeHoursPerDay(40, 5)).toBe(8);
  });

  test('a three-day copy averages 6h', () => {
    // test_copy_calendar_rates :348-349: 18h / 3 days.
    expect(computeHoursPerDay(18, 3)).toBe(6);
  });

  test('a variable calendar averages 7.5h', () => {
    // test_copy_calendar_rates :352-356: 30h / 4 days.
    expect(computeHoursPerDay(30, 4)).toBe(7.5);
  });

  test('no working day gives 0 instead of a division by zero', () => {
    // :237: ... if calendar.days_per_week else 0.
    expect(computeHoursPerDay(40, 0)).toBe(0);
  });
});

describe('computeFullTimeRequiredHours (_compute_full_time_required_hours, :199-207)', () => {
  const none = null;

  test('the reference calendar wins', () => {
    // :202-203.
    expect(
      computeFullTimeRequiredHours({
        referenceCalendarHoursPerWeek: 35,
        companyCalendarHoursPerWeek: 40,
        hoursPerWeek: 20,
      }),
    ).toBe(35);
  });

  test('the company calendar is the fallback', () => {
    // test_reference_calendar_of_other_company :308: company B calendar is 40h.
    expect(
      computeFullTimeRequiredHours({
        referenceCalendarHoursPerWeek: none,
        companyCalendarHoursPerWeek: 40,
        hoursPerWeek: 20,
      }),
    ).toBe(40);
  });

  test('a company calendar with 0 hours still wins when it exists', () => {
    // :204 checks the record, not its hours.
    expect(
      computeFullTimeRequiredHours({
        referenceCalendarHoursPerWeek: none,
        companyCalendarHoursPerWeek: 0,
        hoursPerWeek: 20,
      }),
    ).toBe(0);
  });

  test('the calendar own hours are the last fallback', () => {
    // test_reference_calendar_of_other_company :332-334: no company, half time 20h.
    expect(
      computeFullTimeRequiredHours({
        referenceCalendarHoursPerWeek: none,
        companyCalendarHoursPerWeek: none,
        hoursPerWeek: 20,
      }),
    ).toBe(20);
  });
});

describe('checkCalendarHours (_verify_hours, :257-265)', () => {
  test('fixed calendars are not checked', () => {
    // :260-262: fixed rates come from attendances, always valid.
    expect(
      checkCalendarHours({ calendarType: 'fixed', hoursPerWeek: 200, hoursPerDay: 30 }),
    ).toBeNull();
  });

  test('weekly hours above 168 are rejected', () => {
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 169, hoursPerDay: 8 }),
    ).toBe(HOURS_PER_WEEK_ERROR);
  });

  test('negative weekly hours are rejected', () => {
    expect(checkCalendarHours({ calendarType: 'variable', hoursPerWeek: -1, hoursPerDay: 8 })).toBe(
      HOURS_PER_WEEK_ERROR,
    );
  });

  test('daily hours above 24 are rejected', () => {
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 40, hoursPerDay: 25 }),
    ).toBe(HOURS_PER_DAY_ERROR);
  });

  test('negative daily hours are rejected', () => {
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 40, hoursPerDay: -0.5 }),
    ).toBe(HOURS_PER_DAY_ERROR);
  });

  test('the weekly check comes first', () => {
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 200, hoursPerDay: 30 }),
    ).toBe(HOURS_PER_WEEK_ERROR);
  });

  test('the bounds are inclusive', () => {
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 168, hoursPerDay: 24 }),
    ).toBeNull();
    expect(
      checkCalendarHours({ calendarType: 'undefined', hoursPerWeek: 0, hoursPerDay: 0 }),
    ).toBeNull();
  });
});
