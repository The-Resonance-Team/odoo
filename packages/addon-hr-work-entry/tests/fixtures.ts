// Shared plain-value fixtures for the addon-hr-work-entry tests.
// Records mirror the fields the ports read; no ORM is involved.

import { Intervals } from '@odoo/addon-resource';
import type {
  CalendarLeave,
  SourceInterval,
  VersionRef,
  WorkEntrySourceRecord,
  WorkEntryVal,
} from '../index';

export type Payload = readonly WorkEntrySourceRecord[];

/** Odoo's recordset union for the fixtures: by id, first-seen order. */
export function unionRecords(left: Payload, right: Payload): Payload {
  const result: WorkEntrySourceRecord[] = [];
  for (const record of [...left, ...right]) {
    if (!result.some((existing) => existing.id === record.id)) result.push(record);
  }
  return result;
}

export function intervals(
  list: readonly SourceInterval[],
  keepDistinct = false,
): Intervals<Date, Payload> {
  return new Intervals<Date, Payload>([...list], { keepDistinct, mergeRecords: unionRecords });
}

export function attendance(
  id: bigint,
  workEntryTypeId: bigint | null = null,
): WorkEntrySourceRecord {
  return { id, workEntryTypeId };
}

export function leave(values: Partial<CalendarLeave> & { id: bigint }): CalendarLeave {
  return {
    dateFrom: new Date(0),
    dateTo: new Date(0),
    resourceId: null,
    calendarId: null,
    countAs: 'absence',
    workEntryTypeId: null,
    ...values,
  };
}

export function version(values: Partial<VersionRef> & { id: bigint }): VersionRef {
  return {
    employeeId: 7n,
    companyId: 1n,
    calendarId: 1n,
    tz: 'UTC',
    countryCode: null,
    resourceId: 3n,
    flexible: false,
    fullyFlexible: false,
    ...values,
  };
}

/** A UTC instant, months 0-based like Date.UTC. */
export function utc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): Date {
  return new Date(Date.UTC(year, month, day, hour, minute, second, millisecond));
}

/** The length of an interval or value span, in hours. */
export function hours(span: { readonly dateStart?: Date; readonly dateStop?: Date }): number {
  if (!span.dateStart || !span.dateStop) throw new Error('span without bounds');
  return (span.dateStop.getTime() - span.dateStart.getTime()) / 3_600_000;
}

/** The summed duration of work entry values, in hours. */
export function totalHours(values: readonly WorkEntryVal[]): number {
  return values.reduce((total, value) => total + hours(value), 0);
}

// Shared test fixtures. Tests exercise the package through its entry point
// (packages/README.md); this file is private to tests/.

import { dummyIntervals, naiveDate } from '@odoo/addon-hr-work-entry';
import type {
  AllocationRow,
  ApplyOutputInput,
  ApplyOutputSource,
  EmployeeRef,
  EvaluateRulesSource,
  PipelineInterval,
  TimeRule,
  TimeRuleWorkEntryTypeRef as WorkEntryTypeRef,
  WorkIntervalsByType,
} from '@odoo/addon-hr-work-entry';

export function dt(day: number, hour = 0, minute = 0, month = 6, year = 2026): Date {
  return naiveDate(year, month, day, hour, minute);
}

export function makeRule(overrides: Partial<TimeRule> = {}): TimeRule {
  return {
    id: 1,
    sequence: 10,
    thresholdOperator: 'exceed',
    workingHoursMode: 'schedule_day',
    calendarSource: 'employee',
    expectedHours: 0,
    quantityPeriod: 'day',
    weekStart: '0',
    applyMonday: true,
    applyTuesday: true,
    applyWednesday: true,
    applyThursday: true,
    applyFriday: true,
    applySaturday: true,
    applySunday: true,
    applyOnPublicHolidays: true,
    timingStart: 0,
    timingStop: 24,
    employeeTolerance: 0,
    employerTolerance: 0,
    conditionWorkEntryTypeIds: [],
    workEntryTypeId: null,
    ...overrides,
  };
}

export function makeEmployee(overrides: Partial<EmployeeRef> = {}): EmployeeRef {
  return {
    id: 1,
    timeZone: 'UTC',
    companyId: 1,
    companyCountryId: null,
    resourceId: 1,
    ...overrides,
  };
}

export function makeWorkEntryType(overrides: Partial<WorkEntryTypeRef> = {}): WorkEntryTypeRef {
  return { id: 1, amountRate: 0, countryId: null, ...overrides };
}

export function makeWorkIntervals(
  overrides: Partial<WorkIntervalsByType> = {},
): WorkIntervalsByType {
  return {
    schedule: new Map(),
    leave: new Map(),
    publicLeave: new Map(),
    fullyFlexible: new Map(),
    ...overrides,
  };
}

export function makeEvaluateSource(
  overrides: Partial<EvaluateRulesSource> = {},
): EvaluateRulesSource {
  const spanStart = overrides.spanStart ?? dt(9, 8);
  const spanEnd = overrides.spanEnd ?? dt(9, 17);
  return {
    id: 1,
    employeeId: 1,
    spanStart,
    spanEnd,
    workEntryTypeId: 1,
    breakHours: 0,
    // The mixin default: the whole span, in the employee timezone (UTC here).
    getPipelineIntervalsLocal: () => [[spanStart, spanEnd]],
    ...overrides,
  };
}

export function makeOutputSource(overrides: Partial<ApplyOutputSource> = {}): ApplyOutputSource {
  return {
    id: 1,
    employeeId: 1,
    spanStart: dt(9, 8),
    spanEnd: dt(9, 19),
    workEntryTypeId: 1,
    timeRuleId: null,
    getBreakHours: () => 0,
    getEndWriteVals: (endUtc) => ({ spanEnd: endUtc }),
    getOutputVals: (rule, startUtc, endUtc, pp) => ({
      kind: 'output',
      ruleId: rule.id,
      startUtc,
      endUtc,
      pp: [...pp],
    }),
    getRemainderVals: (startUtc, endUtc) => ({ kind: 'remainder', startUtc, endUtc }),
    getDeficitOccupied: () => dummyIntervals([]),
    getDeficitAlreadyCovered: () => 0,
    ...overrides,
  };
}

export function excessInterval(
  rule: TimeRule,
  start: Date,
  end: Date,
  wet: number | null = rule.workEntryTypeId ?? 1,
): PipelineInterval {
  return { start, end, wet, sourceId: 1, rule, acc: [], pp: new Set() };
}

export function excessMap(
  rule: TimeRule,
  start: Date,
  end: Date,
  wet?: number,
): Map<number, Map<number, PipelineInterval[]>> {
  const intervals = [excessInterval(rule, start, end, wet)];
  return new Map([[1, new Map([[1, intervals]])]]);
}

export function applyInput(overrides: Partial<ApplyOutputInput> = {}): ApplyOutputInput {
  return {
    excess: new Map(),
    deficit: new Map(),
    sources: new Map(),
    employeeTimeZones: new Map([[1, 'UTC']]),
    ...overrides,
  };
}

export function allocHours(rows: readonly AllocationRow[]): number {
  return rows.reduce((total, row) => total + row.hours, 0);
}
