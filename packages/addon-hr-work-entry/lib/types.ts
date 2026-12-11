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
export interface AttendanceSourceRecord extends WorkEntrySourceRecord {}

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
