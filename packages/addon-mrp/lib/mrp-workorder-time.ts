// Pure ports of the Odoo 20 mrp.workorder time-tracking totals.
// Source: odoo-old/addons/mrp/models/mrp_workorder.py
//   _get_actual_duration :684-693
//   _intervals_duration  :989-1004
//   get_duration         :1006-1015
// and the non-calendar part of
//   mrp.workcenter.productivity.loss._convert_to_duration
//     odoo-old/addons/mrp/models/mrp_workcenter.py:498-511
//
// Intervals are merged like odoo.tools.intervals.Intervals: empty intervals
// are dropped, overlapping and adjacent ones are united, and each merged span
// is converted once. The resource calendar behind _convert_to_duration is not
// ported; a caller that has one passes its working minutes.

import { roundTwo } from './round-two';

export interface TimeTrackingEntry {
  /** mrp.workcenter.productivity.date_start; a running timer may be null. */
  readonly dateStart: Date | null;
  /** date_end; null while the timer is running. */
  readonly dateEnd: Date | null;
  /** loss_id.loss_type ('productive', 'performance', 'availability', ...). */
  readonly lossType: string;
  /** workcenter_id.resource_calendar_id is set. */
  readonly workcenterHasCalendar: boolean;
}

export interface DurationOptions {
  /**
   * _convert_to_duration for a loss that is neither productive nor performance
   * on a workcenter with a calendar: working hours between the dates, from
   * mrp.workcenter._get_work_days_data_batch. Required only for such a loss;
   * Odoo counts elapsed minutes otherwise.
   */
  readonly workingHours?: (start: Date, stop: Date) => number;
}

interface Interval<T> {
  readonly start: Date;
  readonly stop: Date;
  readonly value: T;
}

interface MergedInterval<T> {
  readonly start: Date;
  readonly stop: Date;
  readonly values: readonly T[];
}

// Intervals.__init__ (odoo/tools/intervals.py): start < stop only, sorted by
// boundary, a start before a stop at the same time, overlapping and adjacent
// spans united.
function mergeIntervals<T>(intervals: readonly Interval<T>[]): MergedInterval<T>[] {
  const boundaries: { value: Date; opening: boolean; item: T; order: number }[] = [];
  intervals.forEach((interval, order) => {
    if (interval.start.getTime() < interval.stop.getTime()) {
      boundaries.push({ value: interval.start, opening: true, item: interval.value, order });
      boundaries.push({ value: interval.stop, opening: false, item: interval.value, order });
    }
  });
  boundaries.sort((left, right) => {
    const byTime = left.value.getTime() - right.value.getTime();
    if (byTime !== 0) return byTime;
    if (left.opening !== right.opening) return left.opening ? -1 : 1;
    return left.order - right.order;
  });

  const starts: Date[] = [];
  let values: T[] | null = null;
  const merged: MergedInterval<T>[] = [];
  for (const boundary of boundaries) {
    if (boundary.opening) {
      starts.push(boundary.value);
      values = values === null ? [boundary.item] : [...values, boundary.item];
    } else {
      const start = starts.pop();
      if (start === undefined) throw new Error('unbalanced interval boundary');
      if (starts.length === 0) {
        merged.push({ start, stop: boundary.value, values: values ?? [] });
        values = null;
      }
    }
  }
  return merged;
}

function elapsedMinutes(start: Date, stop: Date): number {
  return (stop.getTime() - start.getTime()) / 60000;
}

// _convert_to_duration (mrp_workcenter.py:498-511): the workcenter calendar
// converts non-productive losses to working minutes; everything else is
// elapsed time. The per-loss max is the same value for one loss type, so a
// merged span is converted once.
function convertToDuration(
  interval: MergedInterval<TimeTrackingEntry>,
  options: DurationOptions,
): number {
  const entry = interval.values[0];
  if (entry === undefined) return 0;
  const nonWorkingLoss = entry.lossType !== 'productive' && entry.lossType !== 'performance';
  const hasCalendar = interval.values.some((value) => value.workcenterHasCalendar);
  let duration: number;
  if (nonWorkingLoss && hasCalendar) {
    if (!options.workingHours) {
      throw new Error('working hours are required for a calendar-based loss');
    }
    duration = options.workingHours(interval.start, interval.stop) * 60;
  } else {
    duration = elapsedMinutes(interval.start, interval.stop);
  }
  return roundTwo(duration);
}

// _intervals_duration (mrp_workorder.py:989-1004): merge the spans, then add
// the converted duration of each merged span.
function intervalsDuration(
  intervals: readonly Interval<TimeTrackingEntry>[],
  options: DurationOptions,
): number {
  let duration = 0;
  for (const merged of mergeIntervals(intervals)) {
    duration += convertToDuration(merged, options);
  }
  return duration;
}

/**
 * get_duration (mrp_workorder.py:1006-1015): time entries are grouped by loss
 * type, each group is merged as intervals (a missing start or end falls back to
 * now, the transaction time), and the converted durations are added.
 */
export function getDuration(
  entries: readonly TimeTrackingEntry[],
  now: Date,
  options: DurationOptions = {},
): number {
  const groups = new Map<string, TimeTrackingEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.lossType);
    if (group) group.push(entry);
    else groups.set(entry.lossType, [entry]);
  }

  let duration = 0;
  for (const group of groups.values()) {
    const intervals = group.map((entry) => ({
      start: entry.dateStart ?? now,
      stop: entry.dateEnd ?? now,
      value: entry,
    }));
    duration += intervalsDuration(intervals, options);
  }
  return duration;
}

export interface ActualDurationEntry {
  readonly dateStart: Date;
  readonly dateEnd: Date | null;
}

/**
 * _get_actual_duration (mrp_workorder.py:684-693): ended time entries (before
 * an optional cutoff on their end date) merged as intervals and summed in
 * hours by odoo.tools.date_utils.sum_intervals.
 */
export function getActualDuration(entries: readonly ActualDurationEntry[], cutoff?: Date): number {
  const intervals = entries
    .filter(
      (entry) => entry.dateEnd !== null && (!cutoff || entry.dateEnd.getTime() < cutoff.getTime()),
    )
    .map((entry) => ({ start: entry.dateStart, stop: entry.dateEnd as Date, value: entry }));
  let hours = 0;
  for (const merged of mergeIntervals(intervals)) {
    hours += (merged.stop.getTime() - merged.start.getTime()) / 3600000;
  }
  return hours;
}
