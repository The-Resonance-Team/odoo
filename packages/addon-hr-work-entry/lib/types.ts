// Plain-value types of the hr.work.entry version generation ports.
// Odoo recordsets become ids and value objects: no ORM, recordset, database,
// context or translation. Source: odoo-old/addons/hr_work_entry/models/hr_version.py
// (pinned 67611077d3ee); docs/diff/hr-work-entry-version.md maps every method.

/** A hr.work.entry.type as the generation reads it. */
export interface WorkEntryType {
  readonly id: bigint;
  readonly code: string | null;
  readonly countryCode: string | null;
  /** 'working_time', 'absence' or a payroll extension value. */
  readonly countAs: string;
}

/**
 * The fields the base port reads from a source record
 * (resource.calendar.attendance or resource.calendar.leaves). Extensions add
 * their own payload fields at the call site; the base port never reads them.
 */
export interface WorkEntrySourceRecord {
  readonly id: bigint;
  readonly workEntryTypeId: bigint | null;
}

/** A resource.calendar.attendance payload record. */
export interface CalendarAttendance extends WorkEntrySourceRecord {}

/** A resource.calendar.leaves record. */
export interface CalendarLeave extends WorkEntrySourceRecord {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly resourceId: bigint | null;
  readonly calendarId: bigint | null;
  /** 'absence' or 'working_time' (resource.calendar.leaves.count_as). */
  readonly countAs: string;
}

/**
 * One [start, stop) interval and the records that produced it, the pure form
 * of Odoo's (start, stop, recordset) tuples. Bounds are Date instants; Odoo's
 * naive UTC datetimes are read as UTC.
 */
export type SourceInterval = readonly [
  start: Date,
  stop: Date,
  records: readonly WorkEntrySourceRecord[],
];

/** A version of an employee contract, the fields the generation reads. */
export interface VersionRef {
  readonly id: bigint;
  readonly employeeId: bigint;
  readonly companyId: bigint | null;
  readonly calendarId: bigint | null;
  /** version._get_tz(): the version, employee, company timezone or 'UTC'. */
  readonly tz: string;
  /** version.country_code, for the default work entry type search. */
  readonly countryCode: string | null;
  /** version.employee_id.resource_id. */
  readonly resourceId: bigint | null;
  /** version._is_flexible(). */
  readonly flexible: boolean;
  /** version._is_fully_flexible(). */
  readonly fullyFlexible: boolean;
  /** The has_static_work_entries() override; the base method returns true. */
  readonly staticWorkEntries?: boolean;
}

/** One raw work entry value, before the postprocess. Extension keys are opaque. */
export interface WorkEntryVal {
  [key: string]: unknown;
  dateStart?: Date;
  dateStop?: Date;
  date?: string;
  duration?: number;
  workEntryTypeId?: bigint | null;
  employeeId?: bigint;
  versionId?: bigint;
  companyId?: bigint | null;
}

// Shared plain-data shapes of the hr.time.rule pipeline. Odoo records are
// replaced by ids and value objects; the caller does the ORM mapping.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py (pinned
// 67611077d3ee).

import type { Intervals } from '@odoo/addon-resource';

/** A work entry type, reduced to the fields the rules read. */
export interface WorkEntryTypeRef {
  readonly id: number;
  /** `amount_rate`, read by _compute_amount_rate. */
  readonly amountRate?: number | null;
  /** `include_public_holidays_in_duration`, read by _evaluate_rules. */
  readonly includePublicHolidaysInDuration?: boolean;
  /** `country_id`, used by _compute_country_work_entry_type_ids. */
  readonly countryId?: number | null;
}

export type ThresholdOperator = 'exceed' | 'less_than';
export type WorkingHoursMode = 'schedule_day' | 'schedule_week' | 'day' | 'week';
export type CalendarSource = 'employee' | 'reference';
export type QuantityPeriod = 'day' | 'week';

/**
 * hr.time.rule values. `pp` is the result of `_get_pp_frozenset()`, the
 * localization hook; the default is empty.
 */
export interface TimeRule {
  readonly id: number;
  readonly sequence: number;
  readonly name?: string;
  readonly companyId?: number | null;
  readonly countryId?: number | null;
  readonly employeeDomain?: string | null;
  readonly thresholdOperator: ThresholdOperator;
  readonly workingHoursMode: WorkingHoursMode;
  readonly calendarSource?: CalendarSource | null;
  readonly resourceCalendarId?: number | null;
  readonly expectedHours: number;
  readonly quantityPeriod?: QuantityPeriod | null;
  readonly weekStart?: string | null;
  readonly applyMonday: boolean;
  readonly applyTuesday: boolean;
  readonly applyWednesday: boolean;
  readonly applyThursday: boolean;
  readonly applyFriday: boolean;
  readonly applySaturday: boolean;
  readonly applySunday: boolean;
  readonly applyOnPublicHolidays: boolean;
  readonly timingStart: number;
  readonly timingStop: number;
  readonly employeeTolerance: number;
  readonly employerTolerance: number;
  readonly conditionWorkEntryTypeIds: readonly number[];
  readonly workEntryTypeId: number | null;
  /** `_get_pp_frozenset()`: premium pay ids, empty by default. */
  readonly pp?: ReadonlySet<number>;
  /** `_get_source_annotation_vals(accumulated_pp)`; the default is {}. */
  readonly annotationVals?: (accumulatedPp: ReadonlySet<number>) => Record<string, unknown>;
}

export interface EmployeeRef {
  readonly id: number;
  /** `tz`; a missing timezone falls back to UTC, as hr.employee._get_tz. */
  readonly timeZone?: string | null;
  readonly companyId?: number | null;
  /** The country of the employee's company. */
  readonly companyCountryId?: number | null;
  readonly resourceId?: number | null;
}

/**
 * The pipeline interval `_Iv`: a naive local span, its current work entry
 * type, the source record, the rule that last classified it and the rules it
 * displaced (`acc`), plus premium pay ids (`pp`).
 */
export interface PipelineInterval {
  readonly start: Date;
  readonly end: Date;
  readonly wet: number | null;
  readonly sourceId: number;
  readonly rule: TimeRule | null;
  readonly acc: readonly TimeRule[];
  readonly pp: ReadonlySet<number>;
}

/** One `(start, stop, rule)` interval produced by _evaluate_period. */
export interface SourceRuleInterval {
  readonly start: Date;
  readonly end: Date;
  readonly rule: TimeRule;
}

/** One `(start, stop, source)` tuple entering _evaluate_period. */
export interface RecordInterval {
  readonly start: Date;
  readonly end: Date;
  readonly sourceId: number;
}

/** The source data _evaluate_period reads. */
export interface PeriodSource {
  readonly id: number;
  /** `_get_time_rule_break_hours()`. */
  readonly breakHours: number;
  /** The span start field, naive UTC. */
  readonly spanStart: Date;
  /** The span end field, naive UTC. */
  readonly spanEnd: Date;
}

/** _get_work_intervals result, per employee. */
export interface WorkIntervalsByType {
  readonly schedule: ReadonlyMap<number, Intervals<Date, null>>;
  readonly leave: ReadonlyMap<number, Intervals<Date, null>>;
  readonly publicLeave: ReadonlyMap<number, Intervals<Date, null>>;
  readonly fullyFlexible: ReadonlyMap<number, Intervals<Date, null>>;
}

/** Keyed by calendar id, `false` for the employees' own schedules. */
export type WorkIntervalsByCalendar = ReadonlyMap<number | false, WorkIntervalsByType>;

/** A source record entering _evaluate_rules. */
export interface EvaluateRulesSource {
  readonly id: number;
  readonly employeeId: number;
  /** The span start field, naive UTC. */
  readonly spanStart: Date;
  /** The span end field, naive UTC. */
  readonly spanEnd: Date;
  readonly workEntryTypeId: number | null;
  /** `_get_time_rule_break_hours()`; 0 by default. */
  readonly breakHours?: number;
  /**
   * `_get_pipeline_intervals_local(schedule)`: the segments of the record
   * that enter the pipeline, naive local. The default is the whole span.
   */
  getPipelineIntervalsLocal(
    schedule: Intervals<Date, null>,
  ): readonly (readonly [start: Date, stop: Date])[];
}

export function emptyWorkIntervals(): WorkIntervalsByType {
  return {
    schedule: new Map(),
    leave: new Map(),
    publicLeave: new Map(),
    fullyFlexible: new Map(),
  };
}

export function rulePp(rule: TimeRule): ReadonlySet<number> {
  return rule.pp ?? EMPTY_PP;
}

export function ruleAnnotationVals(
  rule: TimeRule,
  accumulatedPp: ReadonlySet<number>,
): Record<string, unknown> {
  return rule.annotationVals?.(accumulatedPp) ?? {};
}

/** One row of _apply_output's excess/deficit allocation lists. */
export interface AllocationRow {
  readonly employeeId: number;
  readonly ruleId: number;
  readonly hours: number;
  readonly sourceId: number;
  /** `hr.attendance`/`hr.leave` the credit is logged on. */
  readonly logSource:
    | { readonly kind: 'source'; readonly id: number }
    | { readonly kind: 'created'; readonly index: number };
}

export interface SourceWrite {
  readonly sourceId: number;
  readonly values: Record<string, unknown>;
}

/**
 * The source-side hooks of _apply_output. hr.attendance and hr.leave
 * implement them; the pure port receives them as an interface.
 */
export interface ApplyOutputSource {
  readonly id: number;
  readonly employeeId: number;
  /** The span start field, naive UTC. */
  readonly spanStart: Date;
  /** The span end field, naive UTC. */
  readonly spanEnd: Date;
  readonly workEntryTypeId: number | null;
  readonly timeRuleId: number | null;
  /** `_get_time_rule_break_hours()`. */
  getBreakHours(): number;
  /** `_get_time_rule_end_write_vals(end_utc, stop_local)`. */
  getEndWriteVals(endUtc: Date, stopLocal: Date): Record<string, unknown>;
  /** `_get_time_rule_output_vals(rule, df, dt, pp)`. */
  getOutputVals(
    rule: TimeRule,
    startUtc: Date,
    endUtc: Date,
    pp: ReadonlySet<number>,
  ): Record<string, unknown>;
  /** `_get_time_rule_remainder_vals(df, dt)`. */
  getRemainderVals(startUtc: Date, endUtc: Date): Record<string, unknown>;
  /** `_get_time_rule_deficit_occupied(employee_id, start_utc, period_end_utc)`. */
  getDeficitOccupied(employeeId: number, startUtc: Date, periodEndUtc: Date): Intervals<Date, null>;
  /** `_get_time_rule_deficit_already_covered(rule, start_utc, end_utc)`. */
  getDeficitAlreadyCovered(rule: TimeRule, startUtc: Date, endUtc: Date): number;
}

export interface ApplyOutputInput {
  readonly excess: ReadonlyMap<number, ReadonlyMap<number, readonly PipelineInterval[]>>;
  readonly deficit: ReadonlyMap<number, ReadonlyMap<number, readonly SourceRuleInterval[]>>;
  readonly activeIv?: ReadonlyMap<number, ReadonlyMap<number, Intervals<Date, null>>>;
  readonly sources: ReadonlyMap<number, ApplyOutputSource>;
  /** `employee._get_tz()` by employee id. */
  readonly employeeTimeZones: ReadonlyMap<number, string>;
}

export interface ApplyOutputResult {
  /** The values of the records to create; null when there is no source. */
  readonly created: Record<string, unknown>[] | null;
  readonly allSourceIds: ReadonlySet<number>;
  readonly excessAlloc: readonly AllocationRow[];
  readonly deficitAlloc: readonly AllocationRow[];
  readonly sourceWrites: readonly SourceWrite[];
}

export const EMPTY_PP: ReadonlySet<number> = new Set<number>();
