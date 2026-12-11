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
