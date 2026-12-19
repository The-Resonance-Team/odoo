// Pure ports of the res.partner working-hours helpers of hr_calendar.
// Source: odoo-old/addons/hr_calendar/models/res_partner.py (pinned
// 67611077d3ee)
//   get_working_hours_for_all_attendees  :95-116
//   get_working_days_for_all_attendees   :118-135
//   _interval_to_business_hours         :137-202
//   _intervals_to_business_days         :204-217
//   _format_fullcalendar_business_hours :219-240
//   _get_unusual_days                   :242-253
// Recordsets, searches and the user timezone lookup stay in the caller: the
// attendee schedule is an interval provider and the timezone is an input.

import type { CalendarDate, Interval } from '@odoo/addon-resource';
import {
  addCalendarDays,
  calendarDaysBetween,
  Intervals,
  iterateCalendarDays,
} from '@odoo/addon-resource';

import { intersectAll } from './intervals';
import type { TimeOfDay } from './timezone';
import {
  addDaysInTimeZone,
  combineWallDateAndTime,
  formatTimeHm,
  MAX_TIME,
  MIN_TIME,
  wallDate,
  weekdayIndex,
} from './timezone';

/** One entry of FullCalendar's businessHours option. */
export interface BusinessHours {
  readonly daysOfWeek: readonly [number];
  readonly startTime: string;
  readonly endTime: string;
}

/** The 23:59:59 stop of the attendee period (microsecond 0, as _get_unusual_days builds it). */
const END_OF_DAY: TimeOfDay = { hour: 23, minute: 59, second: 59 };

/**
 * _format_fullcalendar_business_hours (:219-240): the FullCalendar
 * business-hours entry; weekday 7 is the dummy that greys the whole week.
 */
export function formatFullcalendarBusinessHours(
  weekday = 7,
  startTime = '00:00',
  endTime = '00:00',
): BusinessHours {
  return { daysOfWeek: [weekday], startTime, endTime };
}

export interface AttendeePeriod {
  readonly start: Date;
  readonly stop: Date;
}

/**
 * The attendee period of get_working_hours_for_all_attendees (:97-99):
 * datetime.fromisoformat(date).replace(hour=0, minute=0, second=0, tzinfo=user
 * tz) and the 23:59:59 stop.
 */
export function getAttendeePeriod(
  dateFrom: CalendarDate,
  dateTo: CalendarDate,
  timeZone: string,
): AttendeePeriod {
  return {
    start: combineWallDateAndTime(dateFrom, MIN_TIME, timeZone),
    stop: combineWallDateAndTime(dateTo, END_OF_DAY, timeZone),
  };
}

/**
 * _interval_to_business_hours (:137-202): every working interval clamped to
 * the period and split per local day into FullCalendar business hours.
 * Without intervals the dummy whole-week entry is returned.
 */
export function intervalToBusinessHours(
  workingIntervals: Intervals<Date, unknown>,
  startPeriod: Date,
  stopPeriod: Date,
  timeZone: string,
): BusinessHours[] {
  if (workingIntervals.isEmpty) {
    return [formatFullcalendarBusinessHours()];
  }
  const businessHours: BusinessHours[] = [];
  for (const [start, stop] of workingIntervals) {
    if (stop.getTime() <= startPeriod.getTime() || start.getTime() >= stopPeriod.getTime()) {
      continue;
    }
    const clampedStart = start.getTime() > startPeriod.getTime() ? start : startPeriod;
    const clampedStop = stop.getTime() < stopPeriod.getTime() ? stop : stopPeriod;

    const startDate = wallDate(clampedStart, timeZone);
    const endDate = wallDate(clampedStop, timeZone);
    if (startDate === endDate) {
      businessHours.push(
        formatFullcalendarBusinessHours(
          (weekdayIndex(startDate) + 1) % 7,
          formatTimeHm(clampedStart, timeZone),
          formatTimeHm(clampedStop, timeZone),
        ),
      );
      continue;
    }

    // Multi-day interval: first day, middle days, last day.
    const firstDayEnd = combineWallDateAndTime(startDate, MAX_TIME, timeZone);
    if (clampedStart.getTime() < firstDayEnd.getTime()) {
      businessHours.push(
        formatFullcalendarBusinessHours(
          (weekdayIndex(startDate) + 1) % 7,
          formatTimeHm(clampedStart, timeZone),
          '23:59',
        ),
      );
    }

    if (calendarDaysBetween(startDate, endDate) > 1) {
      for (let day = addCalendarDays(startDate, 1); day < endDate; day = addCalendarDays(day, 1)) {
        businessHours.push(
          formatFullcalendarBusinessHours((weekdayIndex(day) + 1) % 7, '00:00', '23:59'),
        );
      }
    }

    const lastDayStart = combineWallDateAndTime(endDate, MIN_TIME, timeZone);
    if (lastDayStart.getTime() < clampedStop.getTime()) {
      const endTime = formatTimeHm(clampedStop, timeZone);
      if (endTime !== '00:00') {
        businessHours.push(
          formatFullcalendarBusinessHours((weekdayIndex(endDate) + 1) % 7, '00:00', endTime),
        );
      }
    }
  }
  return businessHours;
}

/**
 * _intervals_to_business_days (:204-217): the local days covered by the
 * working intervals, both ends included.
 */
export function intervalsToBusinessDays(
  workingIntervals: Iterable<Interval<Date, unknown>>,
  timeZone: string,
): Set<CalendarDate> {
  const workingDays = new Set<CalendarDate>();
  for (const [start, stop] of workingIntervals) {
    const startDate = wallDate(start, timeZone);
    const endDate = wallDate(stop, timeZone);
    workingDays.add(startDate);
    if (startDate !== endDate) {
      for (let day = addCalendarDays(startDate, 1); day <= endDate; day = addCalendarDays(day, 1)) {
        workingDays.add(day);
      }
    }
  }
  return workingDays;
}

/**
 * _get_unusual_days (:242-253): every local day of the period mapped to
 * whether it is not a working day, keyed as %Y-%m-%d (the DAILY rrule from the
 * 00:00 start until the 23:59:59 stop).
 */
export function getUnusualDays(
  workingDays: ReadonlySet<CalendarDate>,
  startPeriod: Date,
  stopPeriod: Date,
  timeZone: string,
): Record<CalendarDate, boolean> {
  const result: Record<CalendarDate, boolean> = {};
  const from = wallDate(startPeriod, timeZone);
  const to = wallDate(stopPeriod, timeZone);
  for (const day of iterateCalendarDays(from, to)) {
    result[day] = !workingDays.has(day);
  }
  return result;
}

export interface AttendeeScheduleInput {
  readonly dateFrom: CalendarDate;
  readonly dateTo: CalendarDate;
  /** env.user.tz, or "UTC" when unset. */
  readonly timeZone: string;
  /** res.partner._get_schedule over the expanded period (merge=True). */
  readonly getSchedule: (
    startPeriod: Date,
    stopPeriod: Date,
  ) => ReadonlyMap<number, Intervals<Date, unknown>>;
}

/**
 * get_working_hours_for_all_attendees (:95-116): the common schedule of every
 * attendee over the period, as FullCalendar business hours. The schedule is
 * computed on the period extended by one day on each side so shifts that
 * start or end outside it are captured.
 */
export function getWorkingHoursForAllAttendees(input: AttendeeScheduleInput): BusinessHours[] {
  const { start, stop } = getAttendeePeriod(input.dateFrom, input.dateTo, input.timeZone);
  const scheduleByPartner = input.getSchedule(
    addDaysInTimeZone(start, -1, input.timeZone),
    addDaysInTimeZone(stop, 1, input.timeZone),
  );
  if (scheduleByPartner.size === 0) {
    return [];
  }
  return intervalToBusinessHours(
    intersectAll(scheduleByPartner.values()),
    start,
    stop,
    input.timeZone,
  );
}

/**
 * get_working_days_for_all_attendees (:118-135): the local days of the common
 * attendee schedule, with the same one-day expansion as the hours variant.
 */
export function getWorkingDaysForAllAttendees(input: AttendeeScheduleInput): Set<CalendarDate> {
  const { start, stop } = getAttendeePeriod(input.dateFrom, input.dateTo, input.timeZone);
  const scheduleByPartner = input.getSchedule(
    addDaysInTimeZone(start, -1, input.timeZone),
    addDaysInTimeZone(stop, 1, input.timeZone),
  );
  if (scheduleByPartner.size === 0) {
    return new Set();
  }
  return intervalsToBusinessDays(intersectAll(scheduleByPartner.values()), input.timeZone);
}

/** _get_unusual_days (:242-253): the attendee working days mapped over the period. */
export function computeUnusualDays(input: AttendeeScheduleInput): Record<CalendarDate, boolean> {
  const { start, stop } = getAttendeePeriod(input.dateFrom, input.dateTo, input.timeZone);
  return getUnusualDays(getWorkingDaysForAllAttendees(input), start, stop, input.timeZone);
}
