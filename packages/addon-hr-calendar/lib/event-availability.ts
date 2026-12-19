// Pure ports of the hr_calendar calendar.event extensions.
// Source: odoo-old/addons/hr_calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _compute_unavailable_partner_ids    :15-31
//   get_unusual_days                   :33-50
//   _get_events_interval               :52-89
//   _check_employees_availability_for_event :91-97
// The base compute, the company calendar work intervals and the partner
// schedule are provider inputs; recordsets and writes stay in the caller.

import type { CalendarDate } from '@odoo/addon-resource';
import { calendarDaysBetween, Intervals } from '@odoo/addon-resource';

import { sumIntervals } from './intervals';
import { addDaysInTimeZone, reinterpretAtWallTime } from './timezone';

/** One calendar.event row, reduced to the fields the extension reads. */
export interface CalendarEventRef {
  readonly id: number;
  /** start, a naive UTC datetime; null for Odoo's False. */
  readonly start: Date | null;
  /** stop, a naive UTC datetime; null for Odoo's False. */
  readonly stop: Date | null;
  readonly allday: boolean;
  /** start_date / stop_date, the all-day dates. */
  readonly startDate: CalendarDate | null;
  readonly stopDate: CalendarDate | null;
  readonly partnerIds: readonly number[];
}

export interface CompleteCalendarEvent extends CalendarEventRef {
  readonly start: Date;
  readonly stop: Date;
}

/**
 * The complete_events filter of _compute_unavailable_partner_ids (:18-19):
 * both datetimes set, a positive duration (or a zero one for an all-day
 * event) and at least one attendee.
 */
export function isCompleteEvent(event: CalendarEventRef): event is CompleteCalendarEvent {
  if (event.start === null || event.stop === null || event.partnerIds.length === 0) {
    return false;
  }
  return (
    event.stop.getTime() > event.start.getTime() ||
    (event.stop.getTime() >= event.start.getTime() && event.allday)
  );
}

export interface EventBounds {
  readonly start: Date;
  readonly stop: Date;
}

/**
 * The overall bounds of _get_events_interval (:61-62): the earliest start and
 * latest stop, their naive fields reinterpreted as the company timezone, at
 * 00:00:00 and 23:59:59.
 */
export function getEventsOverallBounds(
  events: readonly CompleteCalendarEvent[],
  companyTimeZone: string,
): EventBounds {
  if (events.length === 0) {
    throw new Error('getEventsOverallBounds needs at least one event');
  }
  let start = events[0].start.getTime();
  let stop = events[0].stop.getTime();
  for (const event of events) {
    start = Math.min(start, event.start.getTime());
    stop = Math.max(stop, event.stop.getTime());
  }
  return {
    start: reinterpretAtWallTime(
      new Date(start),
      { hour: 0, minute: 0, second: 0 },
      companyTimeZone,
    ),
    stop: reinterpretAtWallTime(
      new Date(stop),
      { hour: 23, minute: 59, second: 59 },
      companyTimeZone,
    ),
  };
}

/**
 * _get_events_interval (:52-89): the interval of each event. An all-day event
 * is its company-timezone days intersected with the company work intervals,
 * and is empty when one of its days is a day the company is closed. A timed
 * event is simply its start/stop span (localized() keeps the instant).
 */
export function getEventsIntervals(
  events: readonly CompleteCalendarEvent[],
  globalInterval: Intervals<Date, unknown>,
  companyTimeZone: string,
): Map<number, Intervals<Date, unknown>> {
  const intervalByEvent = new Map<number, Intervals<Date, unknown>>();
  for (const event of events) {
    if (!event.allday) {
      intervalByEvent.set(
        event.id,
        new Intervals<Date, unknown>([[event.start, event.stop, null]]),
      );
      continue;
    }
    const startDay = reinterpretAtWallTime(
      event.start,
      { hour: 0, minute: 0, second: 0 },
      companyTimeZone,
    );
    const stopDay = reinterpretAtWallTime(
      event.stop,
      { hour: 23, minute: 59, second: 59 },
      companyTimeZone,
    );
    if (event.startDate === null || event.stopDate === null) {
      // Odoo computes stop_date - start_date on False and raises a TypeError.
      throw new Error('an all-day event needs start_date and stop_date');
    }
    const days = calendarDaysBetween(event.startDate, event.stopDate) + 1;
    let companyClosed = false;
    for (let index = 0; index < days; index += 1) {
      const dayInterval = new Intervals<Date, unknown>([
        [
          addDaysInTimeZone(startDay, index, companyTimeZone),
          addDaysInTimeZone(stopDay, index, companyTimeZone),
          null,
        ],
      ]);
      if (dayInterval.intersection(globalInterval).isEmpty) {
        companyClosed = true;
        break;
      }
    }
    intervalByEvent.set(
      event.id,
      companyClosed
        ? new Intervals<Date, unknown>()
        : new Intervals<Date, unknown>([[startDay, stopDay, null]]).intersection(globalInterval),
    );
  }
  return intervalByEvent;
}

/**
 * _check_employees_availability_for_event (:91-97): the partners whose
 * schedule does not cover the whole event interval.
 */
export function checkEmployeesAvailabilityForEvent(
  scheduleByPartner: ReadonlyMap<number, Intervals<Date, unknown>>,
  eventInterval: Intervals<Date, unknown>,
): Set<number> {
  const unavailablePartners = new Set<number>();
  const eventHours = sumIntervals(eventInterval);
  for (const [partnerId, schedule] of scheduleByPartner) {
    if (sumIntervals(schedule.intersection(eventInterval)) !== eventHours) {
      unavailablePartners.add(partnerId);
    }
  }
  return unavailablePartners;
}

export interface UnavailablePartnerInput {
  readonly events: readonly CalendarEventRef[];
  /** env.company.tz. */
  readonly companyTimeZone: string;
  /** company.resource_calendar_id._work_intervals_batch(start, stop)[False]. */
  readonly getCompanyWorkIntervals: (start: Date, stop: Date) => Intervals<Date, unknown>;
  /** event.partner_ids._get_schedule(start, stop, merge=False). */
  readonly getPartnerSchedule: (
    partnerIds: readonly number[],
    start: Date,
    stop: Date,
    merge: boolean,
  ) => ReadonlyMap<number, Intervals<Date, unknown>>;
}

/**
 * _compute_unavailable_partner_ids (:15-31): for each complete event with a
 * non-empty interval, the partners unavailable over it. The super() value is
 * the caller's and is unioned there; events with an empty interval are left
 * out of the result.
 */
export function computeUnavailablePartnerIds(
  input: UnavailablePartnerInput,
): Map<number, Set<number>> {
  const unavailableByEvent = new Map<number, Set<number>>();
  const completeEvents = input.events.filter(isCompleteEvent);
  if (completeEvents.length === 0) {
    return unavailableByEvent;
  }
  const bounds = getEventsOverallBounds(completeEvents, input.companyTimeZone);
  const globalInterval = input.getCompanyWorkIntervals(bounds.start, bounds.stop);
  const intervals = getEventsIntervals(completeEvents, globalInterval, input.companyTimeZone);
  for (const event of completeEvents) {
    const eventInterval = intervals.get(event.id) ?? new Intervals<Date, unknown>();
    if (eventInterval.isEmpty) {
      continue;
    }
    const items = [...eventInterval];
    const start = items[0][0];
    const stop = items[items.length - 1][1];
    const scheduleByPartner = input.getPartnerSchedule(event.partnerIds, start, stop, false);
    unavailableByEvent.set(
      event.id,
      checkEmployeesAvailabilityForEvent(scheduleByPartner, eventInterval),
    );
  }
  return unavailableByEvent;
}

/**
 * get_unusual_days (:38-40) branch: when partners are selected and at least
 * one of them has an employee, the partner path is used; otherwise Odoo falls
 * back to the current user's employee.
 */
export function usesPartnerUnusualDays(
  partnerIds: readonly number[],
  hasEmployee: boolean,
): boolean {
  return partnerIds.length > 0 && hasEmployee;
}

export interface UnusualDaysPeriod {
  readonly start: string;
  readonly stop: string | null;
}

/**
 * The naive period strings of the user-employee fallback (:42-49):
 * fromisoformat(date).replace(hour=0, minute=0, second=0) as
 * '%Y-%m-%d %H:%M:%S', and the 23:59:59 stop or None.
 */
export function formatUnusualDaysPeriod(
  dateFrom: string,
  dateTo: string | null,
): UnusualDaysPeriod {
  const dayOf = (value: string): string => {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
    if (!match) {
      throw new Error(`invalid ISO date ${JSON.stringify(value)}`);
    }
    return match[1];
  };
  return {
    start: `${dayOf(dateFrom)} 00:00:00`,
    stop: dateTo === null ? null : `${dayOf(dateTo)} 23:59:59`,
  };
}
