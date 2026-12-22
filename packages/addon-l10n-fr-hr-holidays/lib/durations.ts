// Pure port of the French branch of hr.leave._get_durations.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_durations :105-192
// The base _get_durations is addon-hr-holidays getLeaveDurations; its result is
// the standardDurations input. Calendars, holidays and the stored flag are plain
// values here.

import type { Duration, HalfDayPeriod, RequestUnit } from '@odoo/addon-hr-holidays';
import { addCalendarDays, type CalendarDate, iterateCalendarDays } from '@odoo/addon-resource';

import { type FrenchAttendance, worksOnDate } from './attendance';
import { getPublicHolidayDays, type FrenchPublicHoliday } from './public-holidays';
import { utcDayOf } from './tz';

const DAY_MS = 86_400_000;

function addDay(value: Date): Date {
  return new Date(value.getTime() + DAY_MS);
}

/** One company calendar with the fields the legal count reads. */
export interface FrenchCompanyCalendar {
  readonly id: bigint;
  /** `company.resource_calendar_id`. */
  readonly calendarId: bigint | null;
  readonly isFlexible: boolean;
  readonly attendances: readonly FrenchAttendance[];
}

/** One French leave with every value the legal count reads. */
export interface FrenchDurationLeave {
  readonly id: bigint;
  readonly companyId: bigint | null;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date;
  /** `date_to`, naive UTC (already pushed by the French rules). */
  readonly dateTo: Date;
  readonly requestDateFrom: CalendarDate;
  readonly requestDateTo: CalendarDate;
  readonly requestDateFromPeriod: HalfDayPeriod | null;
  readonly requestDateToPeriod: HalfDayPeriod | null;
  /** `work_entry_type_request_unit`. */
  readonly requestUnit: RequestUnit;
  /** `resource_calendar_id` is set. */
  readonly employeeCalendarId: bigint | null;
  readonly employeeCalendarIsFlexible: boolean;
  readonly employeeAttendances: readonly FrenchAttendance[];
  /** `l10n_fr_date_to_changed`. */
  readonly dateToChanged: boolean;
}

export interface FrenchDurationsInput {
  /** The leaves the French rules apply to. */
  readonly leaves: readonly FrenchDurationLeave[];
  readonly companies: ReadonlyMap<bigint, FrenchCompanyCalendar>;
  /** The global holidays returned by the domain search. */
  readonly publicHolidays: readonly FrenchPublicHoliday[];
  /** The base `_get_durations` result of every leave, by id. */
  readonly standardDurations: ReadonlyMap<bigint, Duration>;
}

/**
 * `_get_durations` for the French leaves (hr_leave.py:105-192): the legal
 * duration is the number of company working days between the (pushed) start and
 * end, minus public holidays, with a half day for a half-day start or end. The
 * hours stay the standard duration's. Non-French leaves keep their standard
 * value, as the first `super` call returns them.
 */
export function getFrenchLeaveDurations(
  input: FrenchDurationsInput,
): ReadonlyMap<bigint, Duration> {
  const result = new Map(input.standardDurations);
  const holidayDaysByCompany = new Map<bigint, ReadonlySet<CalendarDate>>();
  for (const leave of input.leaves) {
    if (leave.companyId === null) {
      throw new Error(`French leave ${leave.id} has no company; company_id is required in Odoo`);
    }
    const company = input.companies.get(leave.companyId);
    if (!company) {
      throw new Error(
        `no calendar data for company ${leave.companyId} of French leave ${leave.id}`,
      );
    }
    let holidayDays = holidayDaysByCompany.get(company.id);
    if (!holidayDays) {
      holidayDays = getPublicHolidayDays(input.publicHolidays, company.id, company.calendarId);
      holidayDaysByCompany.set(company.id, holidayDays);
    }
    // Start on a day the employee works (:135-137).
    let dateStart = leave.dateFrom;
    while (
      leave.employeeCalendarId !== null &&
      !worksOnDate(leave.employeeAttendances, utcDayOf(dateStart), leave.employeeCalendarIsFlexible)
    ) {
      dateStart = addDay(dateStart);
    }
    // Extend the end to the next company working day (:138-141).
    let extendedDateEnd = leave.dateTo;
    while (
      !worksOnDate(
        company.attendances,
        addCalendarDays(utcDayOf(extendedDateEnd), 1),
        company.isFlexible,
      )
    ) {
      extendedDateEnd = addDay(extendedDateEnd);
    }
    const isHalfDayStart =
      leave.requestUnit === 'half_day' &&
      ((leave.requestDateFrom === leave.requestDateTo &&
        leave.requestDateFromPeriod === leave.requestDateToPeriod) ||
        (leave.requestDateFrom !== leave.requestDateTo && leave.requestDateFromPeriod === 'pm'));
    const isHalfDayEnd =
      leave.requestUnit === 'half_day' &&
      leave.requestDateToPeriod === 'am' &&
      !leave.dateToChanged &&
      leave.requestDateFrom !== leave.requestDateTo;
    const startDay = utcDayOf(dateStart);
    const endDay = utcDayOf(extendedDateEnd);
    let legalDays = 0;
    for (const day of iterateCalendarDays(startDay, endDay)) {
      if (holidayDays.has(day)) continue;
      if (worksOnDate(company.attendances, day, company.isFlexible)) {
        legalDays +=
          (isHalfDayStart && day === startDay) || (isHalfDayEnd && day === endDay) ? 0.5 : 1;
      }
    }
    const standard = input.standardDurations.get(leave.id) ?? { days: 0, hours: 0 };
    result.set(leave.id, { days: legalDays, hours: standard.hours });
  }
  return result;
}
