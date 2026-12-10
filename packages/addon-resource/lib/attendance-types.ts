// Plain values of a `resource.calendar.attendance` row. The port keeps only
// the fields its pure functions read; recordsets, ORM context and DML stay in
// the caller.

/** The fields every attendance check reads. */
export interface AttendanceHours {
  readonly hourFrom: number;
  readonly hourTo: number;
  readonly durationHours: number;
  readonly durationBased: boolean;
}

/** An attendance with its record id and weekday. */
export interface IdentifiedAttendance extends AttendanceHours {
  readonly id: number;
  /** Monday is '0', Sunday is '6'. */
  readonly dayofweek: string;
}

/** A line that may be dated and recurring (variable calendars). */
export interface RecurrentAttendance extends IdentifiedAttendance {
  readonly date: Date | null;
  readonly recurrency: boolean;
  readonly recurrencyType: 'days' | 'weeks' | string | null;
  readonly recurrencyInterval: number | null;
  readonly recurrencyUntil: Date | null;
  readonly recurrencyExcludedOccurrences: readonly string[] | null;
}

/** A recurring line with a date, the only shape the collision tree accepts. */
export interface RecurrentAttendanceWithDate extends RecurrentAttendance {
  readonly date: Date;
  readonly recurrency: true;
}
