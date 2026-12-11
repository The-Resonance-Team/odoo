import { describe, expect, test } from 'bun:test';
import {
  dummyIntervals,
  endOfDay,
  evaluatePeriod,
  hoursBetween,
  type PeriodSource,
} from '../index';

import { dt, makeRule } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:953-1099
// (pinned 67611077d3ee). Cases follow the pipeline tests of
// hr_attendance/tests/test_hr_time_rule_pipeline.py, where named.

const dayStart = dt(9);
const dayStop = endOfDay(dt(9));

function source(overrides: Partial<PeriodSource> = {}): PeriodSource {
  return { id: 1, breakHours: 0, spanStart: dt(9, 8), spanEnd: dt(9, 19), ...overrides };
}

function sources(...items: PeriodSource[]): Map<number, PeriodSource> {
  return new Map(items.map((item) => [item.id, item]));
}

describe('exceed', () => {
  // Odoo case: test_partial_overtime_break_stays_on_source_else_branch
  // (test_hr_time_rule_pipeline.py:166-211): 11h gross, 1h break, 8h schedule
  // -> 2h excess tail.
  test('the excess is the tail of the worked interval', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: 'employee' }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 19), sourceId: 1 }],
      schedule: dummyIntervals([
        [dt(9, 8), dt(9, 12)],
        [dt(9, 13), dt(9, 17)],
      ]),
      sources: sources(source({ breakHours: 1 })),
    });
    const excess = result.excess.get(1)!;
    expect(excess).toHaveLength(1);
    expect(excess[0].start).toEqual(dt(9, 17));
    expect(excess[0].end).toEqual(dt(9, 19));
    expect(result.deficit.size).toBe(0);
  });

  test('a fixed expected hours threshold works without a schedule', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: null, expectedHours: 2 }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 12), sourceId: 1 }],
      schedule: dummyIntervals([]),
      sources: sources(source()),
    });
    const [excess] = result.excess.get(1)!;
    expect(excess.start.getTime()).toBe(dt(9, 10).getTime());
    expect(excess.end.getTime()).toBe(dt(9, 12).getTime());
  });

  test('employer tolerance suppresses a small excess', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: 'employee', employerTolerance: 2 }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 19), sourceId: 1 }],
      schedule: dummyIntervals([
        [dt(9, 8), dt(9, 12)],
        [dt(9, 13), dt(9, 17)],
      ]),
      sources: sources(source({ breakHours: 1 })),
    });
    expect(result.excess.size).toBe(0);
  });
});

describe('less than', () => {
  // Undertime is the complement of worked time in the schedule.
  test('the schedule gaps not worked form the deficit', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: 'employee', thresholdOperator: 'less_than' }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 11), sourceId: 1 }],
      schedule: dummyIntervals([[dt(9, 8), dt(9, 17)]]),
      sources: sources(source()),
    });
    const deficit = result.deficit.get(1)!;
    expect(deficit).toHaveLength(1);
    expect(deficit[0].start).toEqual(dt(9, 11));
    expect(deficit[0].end).toEqual(dt(9, 17));
    expect(result.excess.size).toBe(0);
  });

  test('employee tolerance suppresses a small deficit', () => {
    const result = evaluatePeriod({
      rule: makeRule({
        calendarSource: 'employee',
        thresholdOperator: 'less_than',
        employeeTolerance: 6,
      }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 11), sourceId: 1 }],
      schedule: dummyIntervals([[dt(9, 8), dt(9, 17)]]),
      sources: sources(source()),
    });
    expect(result.deficit.size).toBe(0);
  });

  // A duration-based calendar places the deficit right after checkout.
  test('a duration-based schedule places the deficit after checkout', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: 'employee', thresholdOperator: 'less_than' }),
      start: dayStart,
      stop: dayStop,
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 12), sourceId: 1 }],
      schedule: dummyIntervals([[dt(9, 8), dt(9, 16)]]),
      scheduleDurationBased: true,
      sources: sources(source()),
    });
    const deficit = result.deficit.get(1)!;
    expect(deficit[0].start).toEqual(dt(9, 12));
    expect(deficit[0].end).toEqual(dt(9, 16));
    expect(hoursBetween(deficit[0].start, deficit[0].end)).toBeCloseTo(4, 5);
  });

  test('without a calendar source the whole period is available', () => {
    const result = evaluatePeriod({
      rule: makeRule({
        calendarSource: null,
        expectedHours: 8,
        thresholdOperator: 'less_than',
      }),
      start: dt(9, 8),
      stop: dt(9, 17),
      recordIntervals: [{ start: dt(9, 8), end: dt(9, 13), sourceId: 1 }],
      schedule: dummyIntervals([]),
      sources: sources(source()),
    });
    // The 3h deficit is trimmed from the start of the 13:00-17:00 gap.
    const [deficit] = result.deficit.get(1)!;
    expect(deficit.start.getTime()).toBe(dt(9, 14).getTime());
    expect(deficit.end.getTime()).toBe(dt(9, 17).getTime());
  });
});

describe('break proration', () => {
  // Odoo case: test_cross_midnight_break_prorated_across_days
  // (test_hr_time_rule_pipeline.py:40-88): a 3h break over a 6h span gives
  // 2h on the 4h first day and 1h on the 2h second day. Exact midnight stops
  // are used so the time.max microsecond does not enter.
  const spanStart = dt(9, 20);
  const spanEnd = dt(10, 2);
  const breakSource = source({ breakHours: 3, spanStart, spanEnd });

  // The 4h gross slice minus its 2h break is 2h net; with a 1h threshold the
  // excess starts one hour before the slice end.
  test('the first day keeps its share of the break', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: null, expectedHours: 1 }),
      start: dt(9),
      stop: dt(10),
      recordIntervals: [{ start: spanStart, end: dt(10), sourceId: 1 }],
      schedule: dummyIntervals([]),
      sources: sources(breakSource),
    });
    const excess = result.excess.get(1)!;
    expect(excess[0].end).toEqual(dt(10));
    expect(hoursBetween(excess[0].start, excess[0].end)).toBeCloseTo(1, 6);
  });

  // The 2h gross slice minus its 1h break is 1h net; with a 0.5h threshold
  // the excess starts half an hour before the end.
  test('the second day keeps its share of the break', () => {
    const result = evaluatePeriod({
      rule: makeRule({ calendarSource: null, expectedHours: 0.5 }),
      start: dt(10),
      stop: dt(11),
      recordIntervals: [{ start: dt(10), end: spanEnd, sourceId: 1 }],
      schedule: dummyIntervals([]),
      sources: sources(breakSource),
    });
    const excess = result.excess.get(1)!;
    expect(excess[0].end).toEqual(spanEnd);
    expect(hoursBetween(excess[0].start, excess[0].end)).toBeCloseTo(0.5, 6);
  });
});
