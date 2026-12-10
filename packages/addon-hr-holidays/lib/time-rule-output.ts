// Pure output helpers of Odoo 20 hr.time.rule (hr_holidays and hr_work_entry).
// Sources: odoo-old/addons/hr_holidays/models/hr_time_rule.py:50-105 and
// odoo-old/addons/hr_work_entry/models/hr_time_rule.py:675-693 (pinned
// 67611077d3ee). Records and DML stay in the caller.

import type { CalendarDate } from '@odoo/addon-resource';

import { localDateTime } from './local-datetime';

export type OutputMergeKey = string | number | bigint;

/**
 * `_get_output_leave_merge_key` (:100-105): the key deciding when consecutive
 * excess slices make one time off. The default is the rule itself; subclasses
 * add discriminators such as the premium pays.
 */
export function getOutputLeaveMergeKey(
  rule: bigint,
  _accumulatedPp: ReadonlySet<bigint> = new Set(),
): OutputMergeKey {
  return rule;
}

export interface OutputRuleValues {
  readonly id: bigint;
  /** The rule's `work_entry_type_id`, null when unset. */
  readonly workEntryTypeId: bigint | null;
  /** `_get_pp_frozenset()`: premium pay ids attached by this rule. */
  readonly premiumPayIds: ReadonlySet<bigint>;
}

export interface BaseOutputInterval {
  readonly start: Date;
  readonly end: Date;
  /** The current work entry type of the interval. */
  readonly wet: bigint | null;
  readonly rule: OutputRuleValues;
  /** Rules displaced by `rule` (`_Iv.acc`). */
  readonly acc: readonly OutputRuleValues[];
}

export interface ResolvedOutputInterval {
  readonly start: Date;
  readonly end: Date;
  readonly wet: bigint;
  readonly rule: bigint;
  readonly pp: ReadonlySet<bigint>;
}

/**
 * The base `_resolve_output_intervals` of hr_work_entry
 * (hr_work_entry/models/hr_time_rule.py:675-693): sort by start, drop empty
 * intervals and intervals without a type, set the type to the rule's or the
 * current one, and collect the premium pays of the rule and the rules it
 * displaced. The hr_holidays override merges the result (see below).
 */
export function resolveBaseOutputIntervals(
  intervals: Iterable<BaseOutputInterval>,
): ResolvedOutputInterval[] {
  const result: ResolvedOutputInterval[] = [];
  const sorted = [...intervals].sort((left, right) => left.start.getTime() - right.start.getTime());
  for (const interval of sorted) {
    const wet = interval.rule.workEntryTypeId ?? interval.wet;
    if (wet == null || interval.end.getTime() <= interval.start.getTime()) {
      continue;
    }
    const pp = new Set<bigint>();
    for (const rule of [...interval.acc, interval.rule]) {
      for (const premiumPayId of rule.premiumPayIds) {
        pp.add(premiumPayId);
      }
    }
    result.push({ start: interval.start, end: interval.end, wet, rule: interval.rule.id, pp });
  }
  return result;
}

/**
 * `_resolve_output_intervals` of hr_holidays (:50-66): merge consecutive
 * slices that share a merge key, extending the previous end and uniting the
 * premium pays. Slices that only touch the same key are not merged.
 */
export function resolveOutputIntervals<T extends ResolvedOutputInterval>(
  intervals: Iterable<T>,
  mergeKey: (interval: T) => OutputMergeKey = (interval) =>
    getOutputLeaveMergeKey(interval.rule, interval.pp),
): T[] {
  const merged: { interval: T; key: OutputMergeKey }[] = [];
  for (const interval of intervals) {
    const key = mergeKey(interval);
    const last = merged[merged.length - 1];
    if (last && last.interval.end.getTime() === interval.start.getTime() && last.key === key) {
      const pp = new Set([...last.interval.pp, ...interval.pp]);
      merged[merged.length - 1] = { interval: { ...last.interval, end: interval.end, pp }, key };
    } else {
      merged.push({ interval, key });
    }
  }
  return merged.map((entry) => entry.interval);
}
export interface OutputLeaveSource {
  readonly id: bigint;
  readonly resourceCalendarId: bigint | null;
}

export interface OutputLeaveRule {
  readonly id: bigint;
  readonly workEntryTypeId: bigint | null;
}

export interface OutputLeaveValsValues {
  readonly employeeId: bigint;
  /** `employee._get_tz()`; a missing timezone falls back to UTC. */
  readonly employeeTimeZone?: string | null;
  readonly rule: OutputLeaveRule;
  /** Start, a UTC instant (Odoo's naive UTC datetime). */
  readonly dateFrom: Date;
  /** End, a UTC instant. */
  readonly dateTo: Date;
  readonly sourceLeave: OutputLeaveSource;
}

export interface OutputLeaveVals {
  readonly employeeId: bigint;
  readonly workEntryTypeId: bigint | null;
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly requestDateFrom: CalendarDate;
  readonly requestDateTo: CalendarDate;
  readonly requestHourFrom: number;
  readonly requestHourTo: number;
  readonly timeRuleId: bigint;
  readonly sourceLeaveId: bigint;
  readonly resourceCalendarId: bigint | null;
  readonly state: 'validate';
}

/**
 * `_get_output_leave_vals` (:68-98): the creation values of a validated time
 * off output. Request dates and hours come from the UTC span in the
 * employee's timezone; the accumulated premium pays do not reach these values.
 */
export function getOutputLeaveVals(values: OutputLeaveValsValues): OutputLeaveVals {
  const from = localDateTime(values.dateFrom, values.employeeTimeZone);
  const to = localDateTime(values.dateTo, values.employeeTimeZone);
  return {
    employeeId: values.employeeId,
    workEntryTypeId: values.rule.workEntryTypeId,
    dateFrom: values.dateFrom,
    dateTo: values.dateTo,
    requestDateFrom: from.date,
    requestDateTo: to.date,
    requestHourFrom: from.hour + from.minute / 60,
    requestHourTo: to.hour + to.minute / 60,
    timeRuleId: values.rule.id,
    sourceLeaveId: values.sourceLeave.id,
    resourceCalendarId: values.sourceLeave.resourceCalendarId,
    state: 'validate',
  };
}
