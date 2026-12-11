// The rule's timing window: whole days, public holidays and hours.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:532-636
// (pinned 67611077d3ee):
//   _dates_to_day_intervals      :532-562
//   _build_hour_window_intervals :564-590
//   _build_rule_day_intervals    :592-636

import { Intervals, invertIntervals } from '@odoo/addon-resource';
import type { Interval } from '@odoo/addon-resource';

import {
  addDays,
  combineDayAndTime,
  endOfDay,
  floatToTime,
  isEndOfDay,
  isStartOfDay,
  pythonWeekday,
  startOfDay,
} from './datetime';
import { weekdayFlags } from './rule-computes';
import type { TimeRule, WorkIntervalsByType } from './rule-types';

function emptyIntervalMap(): Intervals<Date, null> {
  return new Intervals<Date, null>();
}

/**
 * _dates_to_day_intervals (:532-562): one whole-day interval per day touched
 * by `intervals`. A boundary at midnight belongs to the previous day.
 */
export function datesToDayIntervals(
  intervals: Iterable<Interval<Date, unknown>>,
): Intervals<Date, null> {
  const days = new Set<number>();
  for (const [rawStart, rawStop] of intervals) {
    let start = rawStart;
    if (isEndOfDay(start)) start = addDays(start, 1);
    let stop = rawStop;
    if (isStartOfDay(stop)) stop = addDays(stop, -1);
    const startDay = startOfDay(start).getTime();
    const stopDay = startOfDay(stop).getTime();
    if (stopDay < startDay) continue;
    for (let day = startDay; day <= stopDay; day = addDays(new Date(day), 1).getTime()) {
      days.add(day);
    }
  }
  return new Intervals(
    [...days]
      .sort((left, right) => left - right)
      .map((day) => {
        const date = new Date(day);
        return [startOfDay(date), endOfDay(date), null] as const;
      }),
    { keepDistinct: true },
  );
}

export interface HourWindowInput {
  readonly timingStart: number;
  readonly timingStop: number;
  readonly employees: readonly number[];
  readonly dayIntervalsByEmployee: ReadonlyMap<number, Intervals<Date, null>>;
}

/**
 * _build_hour_window_intervals (:564-590): restrict whole days to the rule's
 * timing hours; a start after the stop wraps around midnight.
 */
export function buildHourWindowIntervals(
  input: HourWindowInput,
): Map<number, Intervals<Date, null>> {
  const result = new Map<number, Intervals<Date, null>>();
  const windowStart = Math.min(input.timingStart, input.timingStop);
  const windowStop = Math.max(input.timingStart, input.timingStop);
  for (const employee of input.employees) {
    let employeeIntervals = result.get(employee) ?? emptyIntervalMap();
    const dayIntervals = input.dayIntervalsByEmployee.get(employee) ?? emptyIntervalMap();
    for (const [intervalStart] of dayIntervals) {
      const day = startOfDay(intervalStart);
      const start = combineDayAndTime(day, floatToTime(windowStart));
      const stop = combineDayAndTime(day, floatToTime(windowStop));
      let window: Intervals<Date, null>;
      if (input.timingStart > input.timingStop) {
        const inverted = invertIntervals(
          [[start, stop]] as [Date, Date][],
          combineDayAndTime(day, floatToTime(0)),
          combineDayAndTime(day, floatToTime(24)),
        );
        window = new Intervals(inverted.map(([from, to]) => [from, to, null] as const));
      } else {
        window = new Intervals([[start, stop, null]]);
      }
      employeeIntervals = employeeIntervals.union(window);
    }
    result.set(employee, employeeIntervals);
  }
  return result;
}

export interface RuleDayIntervalsInput {
  readonly rule: TimeRule;
  readonly minDate: Date;
  readonly maxDate: Date;
  readonly employees: readonly number[];
  readonly workIntervalsByType: WorkIntervalsByType;
}

/**
 * _build_rule_day_intervals (:592-636): the days enabled by the weekday
 * flags, plus or minus public holidays, restricted to the timing hours.
 */
export function buildRuleDayIntervals(
  input: RuleDayIntervalsInput,
): Map<number, Intervals<Date, null>> {
  const flags = weekdayFlags(input.rule);
  const allDays: Date[] = [];
  const first = startOfDay(input.minDate);
  const last = startOfDay(input.maxDate);
  for (let day = first; day.getTime() <= last.getTime(); day = addDays(day, 1)) {
    if (flags[pythonWeekday(day)]) allDays.push(day);
  }
  if (allDays.length === 0 && !input.rule.applyOnPublicHolidays) {
    return new Map(input.employees.map((employee) => [employee, emptyIntervalMap()]));
  }
  const base = new Intervals(allDays.map((day) => [startOfDay(day), endOfDay(day), null] as const));
  const result = new Map<number, Intervals<Date, null>>();
  for (const employee of input.employees) {
    let dayIntervals = base;
    const publicLeave = input.workIntervalsByType.publicLeave.get(employee) ?? emptyIntervalMap();
    const publicHolidayDays = datesToDayIntervals(publicLeave);
    dayIntervals = input.rule.applyOnPublicHolidays
      ? dayIntervals.union(publicHolidayDays)
      : dayIntervals.difference(publicHolidayDays);
    const windowed = buildHourWindowIntervals({
      timingStart: input.rule.timingStart,
      timingStop: input.rule.timingStop,
      employees: [employee],
      dayIntervalsByEmployee: new Map([[employee, dayIntervals]]),
    });
    result.set(employee, windowed.get(employee) ?? emptyIntervalMap());
  }
  return result;
}
