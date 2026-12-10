import { describe, expect, test } from 'bun:test';

import {
  getOutputLeaveMergeKey,
  getOutputLeaveVals,
  resolveBaseOutputIntervals,
  resolveOutputIntervals,
} from '../index';
import type { BaseOutputInterval, OutputRuleValues, ResolvedOutputInterval } from '../index';

// Odoo 20 sources:
//   hr_work_entry/models/hr_time_rule.py:675-693 (base _resolve_output_intervals)
//   hr_holidays/models/hr_time_rule.py:50-66 (merge), :68-98 (output values),
//   :100-105 (merge key)

const at = (time: string): Date => new Date(`2024-01-15T${time}:00Z`);

const ruleOf = (
  id: bigint,
  workEntryTypeId: bigint | null = 7n,
  premiumPayIds: bigint[] = [],
): OutputRuleValues => ({ id, workEntryTypeId, premiumPayIds: new Set(premiumPayIds) });

const baseOf = (
  start: string,
  end: string,
  rule: OutputRuleValues,
  acc: OutputRuleValues[] = [],
  wet: bigint | null = 5n,
): BaseOutputInterval => ({ start: at(start), end: at(end), wet, rule, acc });

interface ResolvedSlice extends ResolvedOutputInterval {
  readonly wetLabel: string;
}

const resolvedOf = (
  start: string,
  end: string,
  rule: bigint,
  pp: bigint[] = [],
  wetLabel = 'slice',
): ResolvedSlice => ({
  start: at(start),
  end: at(end),
  wet: 7n,
  rule,
  pp: new Set(pp),
  wetLabel,
});

describe('resolveBaseOutputIntervals (hr_work_entry _resolve_output_intervals, :675-693)', () => {
  test('the intervals are sorted by start', () => {
    const resolved = resolveBaseOutputIntervals([
      baseOf('10:00', '11:00', ruleOf(1n)),
      baseOf('09:00', '10:00', ruleOf(2n)),
    ]);
    expect(resolved.map((interval) => interval.start)).toEqual([at('09:00'), at('10:00')]);
  });

  test('empty and reversed intervals are dropped', () => {
    const resolved = resolveBaseOutputIntervals([
      baseOf('09:00', '09:00', ruleOf(1n)),
      baseOf('10:00', '09:00', ruleOf(2n)),
      baseOf('09:00', '10:00', ruleOf(3n)),
    ]);
    expect(resolved.map((interval) => interval.rule)).toEqual([3n]);
  });

  test('the rule type wins over the current type, which is the fallback', () => {
    const resolved = resolveBaseOutputIntervals([
      baseOf('09:00', '10:00', ruleOf(1n, 8n), [], 5n),
      baseOf('10:00', '11:00', ruleOf(2n, null), [], 5n),
    ]);
    expect(resolved.map((interval) => interval.wet)).toEqual([8n, 5n]);
  });

  test('an interval without any type is dropped', () => {
    expect(
      resolveBaseOutputIntervals([baseOf('09:00', '10:00', ruleOf(1n, null), [], null)]),
    ).toEqual([]);
  });

  test('premium pays are collected from the rule and the rules it displaced', () => {
    const resolved = resolveBaseOutputIntervals([
      baseOf('09:00', '10:00', ruleOf(1n, 7n, [1n]), [ruleOf(2n, 7n, [2n, 3n])]),
    ]);
    expect([...resolved[0]!.pp]).toEqual([2n, 3n, 1n]);
  });
});

describe('getOutputLeaveMergeKey (:100-105)', () => {
  test('the default key is the rule', () => {
    expect(getOutputLeaveMergeKey(4n)).toBe(4n);
    expect(getOutputLeaveMergeKey(4n, new Set([1n]))).toBe(4n);
  });
});

describe('resolveOutputIntervals (merge, :50-66)', () => {
  test('consecutive slices of the same rule merge, uniting premium pays', () => {
    const merged = resolveOutputIntervals([
      resolvedOf('09:00', '10:00', 1n, [1n]),
      resolvedOf('10:00', '11:00', 1n, [2n]),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.start).toEqual(at('09:00'));
    expect(merged[0]!.end).toEqual(at('11:00'));
    expect([...merged[0]!.pp]).toEqual([1n, 2n]);
    // The other fields of the previous slice are kept (_replace).
    expect(merged[0]!.wetLabel).toBe('slice');
  });

  test('a different rule is not merged', () => {
    const merged = resolveOutputIntervals([
      resolvedOf('09:00', '10:00', 1n),
      resolvedOf('10:00', '11:00', 2n),
      resolvedOf('11:00', '12:00', 1n),
    ]);
    expect(merged.map((slice) => slice.rule)).toEqual([1n, 2n, 1n]);
  });

  test('a gap is not merged', () => {
    const merged = resolveOutputIntervals([
      resolvedOf('09:00', '10:00', 1n),
      resolvedOf('10:30', '11:00', 1n),
    ]);
    expect(merged).toHaveLength(2);
  });

  test('a custom merge key decides, not the rule', () => {
    const merged = resolveOutputIntervals(
      [resolvedOf('09:00', '10:00', 1n), resolvedOf('10:00', '11:00', 2n)],
      () => 'same bucket',
    );
    expect(merged).toHaveLength(1);
  });

  test('an empty input stays empty', () => {
    expect(resolveOutputIntervals([])).toEqual([]);
  });
});

describe('getOutputLeaveVals (_get_output_leave_vals, :68-98)', () => {
  const rule = { id: 3n, workEntryTypeId: 8n };
  const sourceLeave = { id: 5n, resourceCalendarId: 6n };
  const from = new Date('2024-01-15T09:30:00Z');
  const to = new Date('2024-01-15T12:00:00Z');

  test('the values carry the span, the rule, the source and the validated state', () => {
    const vals = getOutputLeaveVals({
      employeeId: 1n,
      employeeTimeZone: 'UTC',
      rule,
      dateFrom: from,
      dateTo: to,
      sourceLeave,
    });
    expect(vals).toEqual({
      employeeId: 1n,
      workEntryTypeId: 8n,
      dateFrom: from,
      dateTo: to,
      requestDateFrom: '2024-01-15',
      requestDateTo: '2024-01-15',
      requestHourFrom: 9.5,
      requestHourTo: 12,
      timeRuleId: 3n,
      sourceLeaveId: 5n,
      resourceCalendarId: 6n,
      state: 'validate',
    });
  });

  test('request dates and hours are local to the employee timezone', () => {
    const brussels = getOutputLeaveVals({
      employeeId: 1n,
      employeeTimeZone: 'Europe/Brussels',
      rule,
      dateFrom: from,
      dateTo: to,
      sourceLeave,
    });
    // January: UTC+1.
    expect(brussels.requestDateFrom).toBe('2024-01-15');
    expect(brussels.requestHourFrom).toBe(10.5);
    expect(brussels.requestHourTo).toBe(13);
  });

  test('summer time is applied', () => {
    const vals = getOutputLeaveVals({
      employeeId: 1n,
      employeeTimeZone: 'Europe/Brussels',
      rule,
      dateFrom: new Date('2024-07-15T09:30:00Z'),
      dateTo: new Date('2024-07-15T12:00:00Z'),
      sourceLeave,
    });
    // July: UTC+2.
    expect(vals.requestHourFrom).toBe(11.5);
    expect(vals.requestHourTo).toBe(14);
  });

  test('a timezone east of UTC shifts the hour', () => {
    const vals = getOutputLeaveVals({
      employeeId: 1n,
      employeeTimeZone: 'Asia/Tokyo',
      rule,
      dateFrom: from,
      dateTo: to,
      sourceLeave,
    });
    // UTC+9.
    expect(vals.requestDateFrom).toBe('2024-01-15');
    expect(vals.requestHourFrom).toBe(18.5);
  });

  test('a UTC span can cross the local day', () => {
    const vals = getOutputLeaveVals({
      employeeId: 1n,
      employeeTimeZone: 'Europe/Brussels',
      rule,
      dateFrom: new Date('2024-01-31T23:30:00Z'),
      dateTo: new Date('2024-02-01T01:00:00Z'),
      sourceLeave,
    });
    expect(vals.requestDateFrom).toBe('2024-02-01');
    expect(vals.requestDateTo).toBe('2024-02-01');
    expect(vals.requestHourFrom).toBe(0.5);
    expect(vals.requestHourTo).toBe(2);
  });

  test('a missing timezone falls back to UTC and an unset type stays null', () => {
    const vals = getOutputLeaveVals({
      employeeId: 1n,
      rule: { id: 3n, workEntryTypeId: null },
      dateFrom: from,
      dateTo: to,
      sourceLeave,
    });
    expect(vals.requestHourFrom).toBe(9.5);
    expect(vals.workEntryTypeId).toBeNull();
  });
});
