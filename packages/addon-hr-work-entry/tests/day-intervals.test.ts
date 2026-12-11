import { describe, expect, test } from 'bun:test';
import {
  buildHourWindowIntervals,
  buildRuleDayIntervals,
  datesToDayIntervals,
  dummyIntervals,
  endOfDay,
  startOfDay,
} from '@odoo/addon-hr-work-entry';

import { dt, makeRule, makeWorkIntervals } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py
// (pinned 67611077d3ee). No Odoo unit test covers these helpers directly;
// cases derive from the source.

describe('dates to day intervals', () => {
  // _dates_to_day_intervals (:532-562).
  test('a span touching two days yields both whole days', () => {
    const days = datesToDayIntervals(dummyIntervals([[dt(8, 8), dt(9, 2)]]));
    expect([...days].map(([start]) => start)).toEqual([startOfDay(dt(8)), startOfDay(dt(9))]);
    expect([...days].map(([, stop]) => stop)).toEqual([endOfDay(dt(8)), endOfDay(dt(9))]);
  });

  test('a boundary at midnight belongs to the previous day', () => {
    const days = datesToDayIntervals(dummyIntervals([[dt(8, 8), dt(9)]]));
    expect([...days]).toHaveLength(1);
    expect([...days][0][0]).toEqual(startOfDay(dt(8)));
  });

  test('a start at the end of day moves to the next day', () => {
    const days = datesToDayIntervals(dummyIntervals([[endOfDay(dt(8)), dt(9, 10)]]));
    expect([...days].map(([start]) => start)).toEqual([startOfDay(dt(9))]);
  });

  test('adjacent days stay distinct', () => {
    const days = datesToDayIntervals(dummyIntervals([[dt(8, 8), dt(9, 2)]]));
    expect(days.length).toBe(2);
  });
});

describe('hour window', () => {
  // _build_hour_window_intervals (:564-590).
  test('a normal window is one segment a day', () => {
    const result = buildHourWindowIntervals({
      timingStart: 9,
      timingStop: 17,
      employees: [1],
      dayIntervalsByEmployee: new Map([
        [1, dummyIntervals([[startOfDay(dt(9)), endOfDay(dt(9))]])],
      ]),
    });
    expect([...result.get(1)!]).toEqual([[dt(9, 9), dt(9, 17), null]]);
  });

  test('a start after the stop wraps around midnight', () => {
    const result = buildHourWindowIntervals({
      timingStart: 22,
      timingStop: 6,
      employees: [1],
      dayIntervalsByEmployee: new Map([
        [1, dummyIntervals([[startOfDay(dt(9)), endOfDay(dt(9))]])],
      ]),
    });
    expect([...result.get(1)!]).toEqual([
      [dt(9, 0), dt(9, 6), null],
      [dt(9, 22), endOfDay(dt(9)), null],
    ]);
  });
});

describe('rule day intervals', () => {
  // _build_rule_day_intervals (:592-632).
  test('weekday flags select the days', () => {
    const rule = makeRule({
      applySaturday: false,
      applySunday: false,
      timingStart: 9,
      timingStop: 17,
    });
    const result = buildRuleDayIntervals({
      rule,
      minDate: dt(8), // Monday
      maxDate: dt(14), // Sunday
      employees: [1],
      workIntervalsByType: makeWorkIntervals(),
    });
    const starts = [...result.get(1)!].map(([start]) => start);
    expect(starts).toEqual([dt(8, 9), dt(9, 9), dt(10, 9), dt(11, 9), dt(12, 9)]);
  });

  test('public holidays are added when applying on them', () => {
    const rule = makeRule({ applyMonday: false, timingStart: 9, timingStop: 17 });
    const publicLeave = new Map([[1, dummyIntervals([[startOfDay(dt(8)), endOfDay(dt(8))]])]]);
    const withHolidays = buildRuleDayIntervals({
      rule,
      minDate: dt(8),
      maxDate: dt(8),
      employees: [1],
      workIntervalsByType: makeWorkIntervals({ publicLeave }),
    });
    expect([...withHolidays.get(1)!]).toEqual([[dt(8, 9), dt(8, 17), null]]);

    const withoutHolidays = buildRuleDayIntervals({
      rule: { ...rule, applyOnPublicHolidays: false },
      minDate: dt(8),
      maxDate: dt(8),
      employees: [1],
      workIntervalsByType: makeWorkIntervals({ publicLeave }),
    });
    expect([...withoutHolidays.get(1)!]).toHaveLength(0);
  });

  test('no enabled day and no public holidays is empty', () => {
    const rule = makeRule({
      applyMonday: false,
      applyTuesday: false,
      applyWednesday: false,
      applyThursday: false,
      applyFriday: false,
      applySaturday: false,
      applySunday: false,
      applyOnPublicHolidays: false,
    });
    const result = buildRuleDayIntervals({
      rule,
      minDate: dt(8),
      maxDate: dt(14),
      employees: [1],
      workIntervalsByType: makeWorkIntervals(),
    });
    expect(result.get(1)?.length).toBe(0);
  });
});
