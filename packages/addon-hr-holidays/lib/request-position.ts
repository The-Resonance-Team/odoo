// Pure ports of the hr.leave calendar position computes.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_request_date_hour_from :439-446
//   _compute_request_date_hour_to   :448-455
//   _reader_tz                     :456-461
//   _get_request_date_hours        :463-490
// The reader timezone (env.tz, `_reader_tz`) is an input.

import type { CalendarDate } from '@odoo/addon-resource';

import type { RequestUnit } from './allowed-durations';
import { convertTimezone, dayParts, truncateToSecond, wallClockAsUtc } from './tz';

/** `request_date_{from,to}_period` (hr_leave.py half-day periods). */
export type HalfDayPeriod = 'am' | 'pm';

export interface RequestPositionInput {
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date | null;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date | null;
  /** `leave.tz`: the request's timezone; unset reads as UTC (:477). */
  readonly tz: string | null;
  /** `env.tz`: the timezone the reader (web client) draws in. */
  readonly readerTz: string;
}

export interface RequestPosition {
  readonly from: Date | null;
  readonly to: Date | null;
}

/** Midnight of `day` shifted by `hour`, as a naive wall clock. */
function dayAtHour(day: CalendarDate, hour: number): Date {
  const { year, month, day: date } = dayParts(day);
  return new Date(Date.UTC(year, month - 1, date, hour));
}

/**
 * `_get_request_date_hours` (hr_leave.py:463-490): the bounds a calendar view
 * draws the request on. Hour requests restamp their wall clock into the
 * reader's timezone; days and half days return midnight or noon of their
 * first and last days, offset by the reader timezone.
 */
export function computeRequestDateHours(input: RequestPositionInput): RequestPosition {
  if (input.requestUnit === 'hour') {
    const leaveTz = input.tz || 'UTC';
    return {
      from: input.dateFrom
        ? truncateToSecond(convertTimezone(input.dateFrom, leaveTz, input.readerTz))
        : null,
      to: input.dateTo
        ? truncateToSecond(convertTimezone(input.dateTo, leaveTz, input.readerTz))
        : null,
    };
  }
  if (!input.requestDateFrom || !input.requestDateTo) {
    return { from: null, to: null };
  }
  const isHalfDay = input.requestUnit === 'half_day';
  const start = dayAtHour(
    input.requestDateFrom,
    isHalfDay && input.requestDateFromPeriod === 'pm' ? 12 : 0,
  );
  const stop = dayAtHour(
    input.requestDateTo,
    isHalfDay && input.requestDateToPeriod === 'am' ? 12 : 24,
  );
  return {
    from: wallClockAsUtc(start, input.readerTz),
    to: wallClockAsUtc(stop, input.readerTz),
  };
}

/** `_compute_request_date_hour_from` (hr_leave.py:439-446). */
export function computeRequestDateHourFrom(input: RequestPositionInput): Date | null {
  return computeRequestDateHours(input).from;
}

/** `_compute_request_date_hour_to` (hr_leave.py:448-455). */
export function computeRequestDateHourTo(input: RequestPositionInput): Date | null {
  return computeRequestDateHours(input).to;
}
