// Interval helpers of the time rule pipeline.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:59-141
// (_trim_hours_from_start, _trim_hours_from_end, _split_by_window) and
// odoo-old/odoo/tools/date_utils.py:450-455 (sum_intervals), pinned
// 67611077d3ee. Intervals are half-open [start, stop) spans.

import { Intervals } from '@odoo/addon-resource';
import type { Interval } from '@odoo/addon-resource';

import { MS_PER_HOUR } from './datetime';
import type { PipelineInterval } from './types';

/** odoo/tools/date_utils.py sum_intervals: the total duration in hours. */
export function sumIntervals(intervals: Iterable<Interval<Date, unknown>>): number {
  let total = 0;
  for (const [start, stop] of intervals) {
    total += (stop.getTime() - start.getTime()) / MS_PER_HOUR;
  }
  return total;
}

/** _trim_hours_from_start (:59-73): remove hours from the beginning. */
export function trimHoursFromStart(
  intervals: Iterable<Interval<Date, unknown>>,
  hours: number,
): [Date, Date, unknown][] {
  let remaining = hours;
  const result: [Date, Date, unknown][] = [];
  for (const [start, end, records] of intervals) {
    if (remaining <= 0) {
      result.push([start, end, records]);
      continue;
    }
    const slot = (end.getTime() - start.getTime()) / MS_PER_HOUR;
    if (slot <= remaining) {
      remaining -= slot;
    } else {
      result.push([new Date(start.getTime() + remaining * MS_PER_HOUR), end, records]);
      remaining = 0;
    }
  }
  return result;
}

/** _trim_hours_from_end (:76-91): remove hours from the end. */
export function trimHoursFromEnd(
  intervals: Iterable<Interval<Date, unknown>>,
  hours: number,
): [Date, Date, unknown][] {
  let remaining = hours;
  const result: [Date, Date, unknown][] = [];
  const list = [...intervals];
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const [start, end, records] = list[index];
    if (remaining <= 0) {
      result.push([start, end, records]);
      continue;
    }
    const slot = (end.getTime() - start.getTime()) / MS_PER_HOUR;
    if (slot <= remaining) {
      remaining -= slot;
    } else {
      result.push([start, new Date(end.getTime() - remaining * MS_PER_HOUR), records]);
      remaining = 0;
    }
  }
  return result.reverse();
}

export interface SplitByWindowResult {
  readonly inside: PipelineInterval[];
  readonly outside: PipelineInterval[];
}

/**
 * _split_by_window (:109-141): partition pipeline intervals by a rule
 * window, keeping the payload of each portion.
 */
export function splitByWindow(
  intervals: Iterable<PipelineInterval>,
  window: Iterable<Interval<Date, unknown>>,
): SplitByWindowResult {
  const inside: PipelineInterval[] = [];
  const outside: PipelineInterval[] = [];
  const windowSegments = [...window].map(([start, stop]) => [start, stop] as const);
  for (const interval of intervals) {
    let previous = interval.start;
    for (const [windowStart, windowStop] of windowSegments) {
      const clipStart = new Date(Math.max(interval.start.getTime(), windowStart.getTime()));
      const clipStop = new Date(Math.min(interval.end.getTime(), windowStop.getTime()));
      if (clipStart.getTime() < clipStop.getTime()) {
        if (previous.getTime() < clipStart.getTime()) {
          outside.push({ ...interval, start: previous, end: clipStart });
        }
        inside.push({ ...interval, start: clipStart, end: clipStop });
        previous = clipStop;
      }
    }
    if (previous.getTime() < interval.end.getTime()) {
      outside.push({ ...interval, start: previous, end: interval.end });
    }
  }
  return { inside, outside };
}

/** The Odoo dummy payload: an empty resource.calendar, null here. */
export function dummyIntervals(
  intervals: Iterable<readonly [Date, Date]>,
  keepDistinct = false,
): Intervals<Date, null> {
  return new Intervals(
    [...intervals].map(([start, stop]) => [start, stop, null] as const),
    { keepDistinct },
  );
}

export function pipelineIntervals(
  intervals: Iterable<PipelineInterval>,
  keepDistinct = false,
): Intervals<Date, null> {
  return dummyIntervals(
    [...intervals].map((interval) => [interval.start, interval.end] as const),
    keepDistinct,
  );
}

/** Hours of a plain [start, stop] list, as Odoo sums them. */
export function hoursOf(intervals: Iterable<readonly [Date, Date]>): number {
  let total = 0;
  for (const [start, stop] of intervals) {
    total += (stop.getTime() - start.getTime()) / MS_PER_HOUR;
  }
  return total;
}
