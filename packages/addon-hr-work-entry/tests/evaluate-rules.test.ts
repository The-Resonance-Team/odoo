import { describe, expect, test } from 'bun:test';
import { dummyIntervals, endOfDay, evaluateRules } from '@odoo/addon-hr-work-entry';
import type { WorkIntervalsByType } from '@odoo/addon-hr-work-entry';

import { dt, makeEmployee, makeEvaluateSource, makeRule, makeWorkIntervals } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:1101-1274
// (pinned 67611077d3ee). Cases follow
// hr_attendance/tests/test_hr_time_rule_pipeline.py where named.

const eightHourDay = [
  [dt(9, 8), dt(9, 12)],
  [dt(9, 13), dt(9, 17)],
] as const;

function calendarMap(
  overrides: Partial<WorkIntervalsByType> = {},
): Map<number | false, WorkIntervalsByType> {
  return new Map([[false, makeWorkIntervals(overrides)]]);
}

const anyEmployee = (): number[] => [1];

describe('overtime rule over a day', () => {
  // Odoo case: test_partial_overtime_break_stays_on_source_else_branch
  // (test_hr_time_rule_pipeline.py:166-211).
  test('the excess of the schedule day is classified by the rule', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: 'employee',
      quantityPeriod: 'day',
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(9, 8), spanEnd: dt(9, 19), breakHours: 1 })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap({
        schedule: new Map([[1, dummyIntervals(eightHourDay)]]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const intervals = result.excess.get(1)?.get(1) ?? [];
    expect(intervals).toHaveLength(1);
    expect(intervals[0].start).toEqual(dt(9, 17));
    expect(intervals[0].end).toEqual(dt(9, 19));
    expect(intervals[0].rule?.id).toBe(1);
  });

  // Odoo case: test_single_day_two_rules_break_stays_on_source
  // (test_hr_time_rule_pipeline.py:269-341): a second rule on the first
  // rule's output splits the overtime tail again.
  test('a later rule sees the output of an earlier one', () => {
    const first = makeRule({
      id: 1,
      calendarSource: 'employee',
      quantityPeriod: 'day',
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const second = makeRule({
      id: 2,
      sequence: 20,
      calendarSource: null,
      expectedHours: 3,
      quantityPeriod: 'day',
      conditionWorkEntryTypeIds: [2],
      workEntryTypeId: 3,
    });
    const result = evaluateRules({
      rules: [first, second],
      sources: [makeEvaluateSource({ spanStart: dt(9, 8), spanEnd: dt(9, 22), breakHours: 1 })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap({
        schedule: new Map([[1, dummyIntervals(eightHourDay)]]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const intervals = result.excess.get(1)?.get(1) ?? [];
    expect(intervals).toHaveLength(2);
    expect(intervals[0].rule?.id).toBe(1);
    expect(intervals[0].start).toEqual(dt(9, 17));
    expect(intervals[0].end).toEqual(intervals[1].start);
    expect(intervals[1].rule?.id).toBe(2);
    expect(intervals[1].end).toEqual(dt(9, 22));
  });

  // A weekly rule groups the days of the same week into one period.
  test('weekly rules evaluate the whole week together', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: 'employee',
      quantityPeriod: 'week',
      weekStart: '0',
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [
        makeEvaluateSource({ id: 1, spanStart: dt(8, 8), spanEnd: dt(8, 18) }),
        makeEvaluateSource({ id: 2, spanStart: dt(9, 8), spanEnd: dt(9, 16) }),
        makeEvaluateSource({ id: 3, spanStart: dt(10, 8), spanEnd: dt(10, 16) }),
      ],
      employees: [makeEmployee()],
      start: dt(8),
      end: dt(14),
      workIntervalsByCalendar: calendarMap({
        schedule: new Map([
          [
            1,
            dummyIntervals([
              [dt(8, 8), dt(8, 16)],
              [dt(9, 8), dt(9, 16)],
              [dt(10, 8), dt(10, 16)],
            ]),
          ],
        ]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const intervals = result.excess.get(1)?.get(3) ?? [];
    expect(intervals).toHaveLength(1);
    expect(intervals[0].start).toEqual(dt(10, 14));
    expect(intervals[0].end).toEqual(dt(10, 16));
  });

  // Odoo case: test_output_at_check_in_break_moves_to_regular_remainder
  // (test_hr_time_rule_pipeline.py:443-477), the night rule part.
  test('the timing window clips the matching intervals', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: null,
      expectedHours: 0,
      timingStart: 0,
      timingStop: 5,
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(9, 3), spanEnd: dt(9, 12) })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap(),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const intervals = result.excess.get(1)?.get(1) ?? [];
    expect(intervals).toHaveLength(1);
    expect(intervals[0].start).toEqual(dt(9, 3));
    expect(intervals[0].end).toEqual(dt(9, 5));
  });

  test('a premium-pay-only rule tags without changing the type', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: null,
      expectedHours: 0,
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: null,
      pp: new Set([7]),
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(9, 8), spanEnd: dt(9, 12) })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap(),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const intervals = result.excess.get(1)?.get(1) ?? [];
    expect(intervals).toHaveLength(1);
    expect(intervals[0].wet).toBe(1);
    expect(intervals[0].rule?.id).toBe(1);
  });

  test('a weekday flag excluded by the rule removes the day', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: null,
      expectedHours: 0,
      applySaturday: false,
      applySunday: false,
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(13, 8), spanEnd: dt(13, 12) })],
      employees: [makeEmployee()],
      start: dt(13),
      end: dt(13),
      workIntervalsByCalendar: calendarMap(),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    expect(result.excess.get(1)?.get(1) ?? []).toHaveLength(0);
  });

  test('a public holiday is removed when the rule does not apply on it', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: null,
      expectedHours: 0,
      applyOnPublicHolidays: false,
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(10, 8), spanEnd: dt(10, 12) })],
      employees: [makeEmployee()],
      start: dt(10),
      end: dt(10),
      workIntervalsByCalendar: calendarMap({
        publicLeave: new Map([[1, dummyIntervals([[dt(10), dt(10, 23, 59)]])]]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    expect(result.excess.get(1)?.get(1) ?? []).toHaveLength(0);
  });

  test('a fully flexible period is skipped for employee-schedule rules', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: 'employee',
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(9, 8), spanEnd: dt(9, 12) })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap({
        fullyFlexible: new Map([[1, dummyIntervals([[dt(9), endOfDay(dt(9))]])]]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    expect(result.excess.get(1)?.get(1) ?? []).toHaveLength(0);
  });

  test('an undertime rule reports a deficit on the source', () => {
    const rule = makeRule({
      id: 1,
      calendarSource: 'employee',
      thresholdOperator: 'less_than',
      conditionWorkEntryTypeIds: [1],
      workEntryTypeId: 2,
    });
    const result = evaluateRules({
      rules: [rule],
      sources: [makeEvaluateSource({ spanStart: dt(9, 8), spanEnd: dt(9, 11) })],
      employees: [makeEmployee()],
      start: dt(9),
      end: dt(9),
      workIntervalsByCalendar: calendarMap({
        schedule: new Map([[1, dummyIntervals([[dt(9, 8), dt(9, 17)]])]]),
      }),
      getScheduleCalendar: () => null,
      getApplicableEmployeeIds: anyEmployee,
    });
    const deficit = result.deficit.get(1)?.get(1) ?? [];
    expect(deficit).toHaveLength(1);
    expect(deficit[0].start).toEqual(dt(9, 11));
    expect(deficit[0].end).toEqual(dt(9, 17));
  });
});
