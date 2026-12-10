// Pure ports of the hr.attendance time rule hooks.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _get_time_rule_deficit_occupied        :744-757
//   _get_time_rule_output_vals            :759-765
//   _get_time_rule_remainder_vals         :767-778
//   _get_source_extra_fields_domain       :780-785
//   _get_time_rule_break_hours            :787-792
//   _get_write_source_extra_source_fields :794-799
// The rule engine itself is hr.time.rule, outside this package; the ORM
// searches are replaced by the rows they would return.

import { Intervals } from '@odoo/addon-resource';

/** One attendance row, as the deficit-occupied search sees it. */
export interface OccupiedAttendance {
  readonly employeeId: number;
  /** `check_in`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `check_out`, a naive UTC datetime; null while open. */
  readonly checkOut: Date | null;
  /** `state`; refused attendances are not occupied. */
  readonly state: string;
}

export interface TimeRuleDeficitOccupiedValues {
  readonly employeeId: number;
  /** `start_utc`. */
  readonly start: Date;
  /** `period_end_utc`. */
  readonly periodEnd: Date;
  /** The attendances the ORM search would consider. */
  readonly attendances: readonly OccupiedAttendance[];
}

/**
 * `_get_time_rule_deficit_occupied` (:744-757): the spans of the employee's
 * attendances overlapping `[start, periodEnd]`, refused ones excepted, as
 * distinct intervals (adjacent attendances stay apart), so that undertime
 * outputs are placed outside of them. The payload is Odoo's dummy empty
 * `resource.calendar`, null here.
 */
export function getTimeRuleDeficitOccupied(
  values: TimeRuleDeficitOccupiedValues,
): Intervals<Date, null> {
  const intervals: (readonly [Date, Date, null])[] = [];
  for (const attendance of values.attendances) {
    if (attendance.employeeId !== values.employeeId) continue;
    if (!attendance.checkOut) continue;
    if (attendance.checkIn.getTime() >= values.periodEnd.getTime()) continue;
    if (attendance.checkOut.getTime() <= values.start.getTime()) continue;
    if (attendance.state === 'refused') continue;
    intervals.push([attendance.checkIn, attendance.checkOut, null]);
  }
  return new Intervals(intervals, { keepDistinct: true });
}

/** The arguments hr.attendance forwards to the rule. */
export interface TimeRuleOutputArgs {
  readonly employeeId: number;
  /** `df`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `dt`, a naive UTC datetime. */
  readonly checkOut: Date;
  /** `self.id`: the source attendance. */
  readonly sourceAttendanceId: number;
  /** `pp`: the accumulated premium pay ids. */
  readonly accumulatedPp: ReadonlySet<number>;
}

/** The `hr.time.rule` side of the delegation (hr_time_rule.py:21-40), not ported here. */
export interface TimeRuleOutputSource<T> {
  getOutputAttendanceVals(args: TimeRuleOutputArgs): T;
}

export interface TimeRuleOutputValues<T> extends TimeRuleOutputArgs {
  readonly rule: TimeRuleOutputSource<T>;
}

/**
 * `_get_time_rule_output_vals` (:759-765): delegate to the rule's
 * `_get_output_attendance_vals` with the employee, the span, the source
 * attendance and the accumulated premium pay ids.
 */
export function getTimeRuleOutputVals<T>(values: TimeRuleOutputValues<T>): T {
  const { rule, ...args } = values;
  return rule.getOutputAttendanceVals(args);
}

export interface TimeRuleRemainderValues {
  readonly employeeId: number;
  /** `df`, a naive UTC datetime. */
  readonly checkIn: Date;
  /** `dt`, a naive UTC datetime. */
  readonly checkOut: Date;
  readonly sourceAttendanceId: number;
}

export interface TimeRuleRemainderVals {
  readonly employeeId: number;
  readonly checkIn: Date;
  readonly checkOut: Date;
  readonly sourceAttendanceId: number;
}

/**
 * `_get_time_rule_remainder_vals` (:767-778): the creation values of a
 * remainder attendance, keyed like Odoo's dict.
 */
export function getTimeRuleRemainderVals(values: TimeRuleRemainderValues): TimeRuleRemainderVals {
  return {
    employeeId: values.employeeId,
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    sourceAttendanceId: values.sourceAttendanceId,
  };
}

/** One Odoo domain leaf, `(field, operator, value)`. */
export type TimeRuleSourceDomainLeaf = readonly [field: string, operator: '=', value: unknown];
/** An Odoo domain in its flat AND form. */
export type TimeRuleSourceDomain = readonly TimeRuleSourceDomainLeaf[];

/**
 * `_get_source_extra_fields_domain` (:780-785): only validated attendances
 * are time rule sources.
 */
export function getSourceExtraFieldsDomain(): TimeRuleSourceDomain {
  return [['state', '=', 'validated']];
}

/**
 * `_get_time_rule_break_hours` (:787-792): the break, which the time rules
 * do not count as worked time; Odoo's False is 0.
 */
export function getTimeRuleBreakHours(breakDuration: number | null): number {
  return breakDuration ?? 0;
}

/** The attendance fields whose write re-runs the time rules. */
export type SourceExtraField = 'work_entry_type_id' | 'state' | 'break_duration';

/**
 * `_get_write_source_extra_source_fields` (:794-799): writing the work entry
 * type, the state or the break also runs the rules.
 */
export function getWriteSourceExtraSourceFields(): ReadonlySet<SourceExtraField> {
  return new Set<SourceExtraField>(['work_entry_type_id', 'state', 'break_duration']);
}
