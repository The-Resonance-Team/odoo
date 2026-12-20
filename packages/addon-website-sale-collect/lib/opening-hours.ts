// Opening hours and closing dates of a pickup warehouse
// (website_sale_collect/models/stock_warehouse.py:54-143).

import { OPENING_HOURS_LOOKUP_DAYS } from './constants';

/** One resource.calendar.attendance row (stock_warehouse.py:80-90). */
export interface OpeningAttendance {
  readonly dayOfWeek: string;
  readonly hourFrom: number;
  readonly hourTo: number;
}

/** One resource.calendar.leaves row (stock_warehouse.py:120-142). */
export interface ClosingLeave {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly countAs: string;
}

/** One work interval start, already computed by resource.calendar (stock_warehouse.py:101-103). */
export interface WorkInterval {
  readonly start: Date;
}

/** Python's round: halves go to the even neighbour. */
function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference > 0.5) return floor + 1;
  if (difference < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * `odoo.tools.misc.format_duration` (odoo/tools/misc.py:1627-1638), used by
 * `_format_opening_hours` (stock_warehouse.py:80-90): a float hour span as
 * HH:MM, with a minus sign for negative values.
 */
export function formatDuration(value: number): string {
  const totalMinutes = Math.abs(value) * 60;
  let hours = Math.floor(totalMinutes / 60);
  let minutes = pythonRound(totalMinutes - hours * 60);
  if (minutes === 60) {
    minutes = 0;
    hours += 1;
  }
  const padded = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return value < 0 ? `-${padded}` : padded;
}

/**
 * `_format_opening_hours` (stock_warehouse.py:78-90): every day of the week,
 * `'0'` to `'6'`, maps to its attendance periods; a day without attendance is
 * an empty list.
 */
export function formatOpeningHours(
  attendances: readonly OpeningAttendance[],
): Record<string, string[]> {
  const openingHours: Record<string, string[]> = {};
  for (let day = 0; day < 7; day += 1) {
    openingHours[String(day)] = [];
  }
  for (const attendance of attendances) {
    const periods = openingHours[attendance.dayOfWeek];
    if (!periods) {
      throw new Error(`invalid day of week: ${attendance.dayOfWeek}`);
    }
    periods.push(`${formatDuration(attendance.hourFrom)} - ${formatDuration(attendance.hourTo)}`);
  }
  return openingHours;
}

/** The opening hours timezone: calendar company, then env company, then UTC
 * (stock_warehouse.py:71). */
export function selectOpeningHoursTimeZone(
  companyTimeZone: string | false | null | undefined,
  envCompanyTimeZone: string | false | null | undefined,
): string {
  return companyTimeZone || envCompanyTimeZone || 'UTC';
}

/**
 * `datetime.astimezone(tz).date()` as used at stock_warehouse.py:72,102,131-134:
 * the calendar date of an instant in the given IANA timezone, as YYYY-MM-DD.
 */
export function localDateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Arguments of `_get_pickup_next_open_date` (stock_warehouse.py:92-118). */
export interface PickupNextOpenDateInput {
  readonly now: Date;
  readonly workIntervals: readonly WorkInterval[];
  /** Start dates of the work intervals, in the opening-hours timezone. */
  readonly workingDates: readonly string[];
  readonly estimatedDates?: readonly string[];
}

/**
 * `_get_pickup_next_open_date` (stock_warehouse.py:92-118). The
 * `_work_intervals_batch(now, limit)` computation and the timezone conversion
 * of interval starts are caller-supplied; `OPENING_HOURS_LOOKUP_DAYS` bounds
 * the requested window. With estimated dates, the earliest working date at or
 * after the first estimate wins, preferring one of the estimates; without
 * them, the first working date is returned unless the store is open now.
 */
export function getPickupNextOpenDate(input: PickupNextOpenDateInput): string {
  const workingDates = [...new Set(input.workingDates)];
  const estimatedDates = input.estimatedDates ?? [];
  if (estimatedDates.length > 0) {
    const candidates = workingDates.filter((day) => day >= estimatedDates[0]);
    if (candidates.length > 0) {
      const estimated = new Set(estimatedDates);
      const intersection = candidates.filter((day) => estimated.has(day));
      return (intersection.length > 0 ? intersection : candidates)[0];
    }
    return '';
  }
  if (workingDates.length > 0) {
    const firstInterval = input.workIntervals[0];
    const isOpenNow =
      firstInterval !== undefined && firstInterval.start.getTime() <= input.now.getTime();
    return isOpenNow ? '' : workingDates[0];
  }
  return '';
}

/** Arguments of `_get_exceptional_closing_dates` (stock_warehouse.py:120-143). */
export interface ExceptionalClosingDatesInput {
  readonly leaves: readonly ClosingLeave[];
  readonly now: Date;
  readonly timeZone: string;
}

/** One upcoming exceptional closing period (stock_warehouse.py:137-142). */
export interface ExceptionalClosingDate {
  date_from: string;
  date_to: string;
}

/**
 * `_get_exceptional_closing_dates` (stock_warehouse.py:120-143): absences that
 * overlap the next `OPENING_HOURS_LOOKUP_DAYS` days, sorted by start, each
 * converted to the opening-hours timezone's calendar dates.
 */
export function getExceptionalClosingDates(
  input: ExceptionalClosingDatesInput,
): ExceptionalClosingDate[] {
  const limit = new Date(input.now.getTime() + OPENING_HOURS_LOOKUP_DAYS * 86_400_000);
  return input.leaves
    .filter(
      (leave) =>
        leave.countAs === 'absence' &&
        leave.dateTo.getTime() >= input.now.getTime() &&
        leave.dateFrom.getTime() <= limit.getTime(),
    )
    .slice()
    .sort((left, right) => left.dateFrom.getTime() - right.dateFrom.getTime())
    .map((leave) => ({
      date_from: localDateInTimeZone(leave.dateFrom, input.timeZone),
      date_to: localDateInTimeZone(leave.dateTo, input.timeZone),
    }));
}

/** Arguments of `_prepare_pickup_availability_data` (stock_warehouse.py:54-76). */
export interface PickupAvailabilityInput {
  readonly hasOpeningHours: boolean;
  readonly openingHoursCompanyTimeZone?: string | false | null;
  readonly envCompanyTimeZone?: string | false | null;
  readonly attendances: readonly OpeningAttendance[];
  readonly closingLeaves: readonly ClosingLeave[];
  readonly now: Date;
  readonly workIntervals: readonly WorkInterval[];
  readonly workingDates: readonly string[];
  readonly estimatedDates?: readonly string[];
}

/** Availability information merged into a pickup location (stock_warehouse.py:60-64). */
export interface PickupAvailabilityData {
  opening_hours: Record<string, string[]>;
  next_open_date: string;
  closing_dates: ExceptionalClosingDate[];
}

/**
 * `_prepare_pickup_availability_data` (stock_warehouse.py:54-76): without
 * opening hours every field keeps its empty default, otherwise the formatted
 * hours, the next open date and the upcoming closing dates.
 */
export function preparePickupAvailabilityData(
  input: PickupAvailabilityInput,
): PickupAvailabilityData {
  if (!input.hasOpeningHours) {
    return { opening_hours: {}, next_open_date: '', closing_dates: [] };
  }
  const timeZone = selectOpeningHoursTimeZone(
    input.openingHoursCompanyTimeZone,
    input.envCompanyTimeZone,
  );
  return {
    opening_hours: formatOpeningHours(input.attendances),
    next_open_date: getPickupNextOpenDate({
      now: input.now,
      workIntervals: input.workIntervals,
      workingDates: input.workingDates,
      estimatedDates: input.estimatedDates,
    }),
    closing_dates: getExceptionalClosingDates({
      leaves: input.closingLeaves,
      now: input.now,
      timeZone,
    }),
  };
}
