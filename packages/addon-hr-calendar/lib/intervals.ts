// Interval set helpers shared by the hr_calendar ports.
// Source: odoo-old/odoo/tools/date_utils.py (pinned 67611077d3ee)
//   sum_intervals :450-455
// and odoo-old/odoo/tools/intervals.py for the `&` folding Odoo does with
// reduce(Intervals.__and__, ...).

import type { Interval } from '@odoo/addon-resource';
import { Intervals } from '@odoo/addon-resource';

/** sum_intervals: total duration of the intervals, in hours. */
export function sumIntervals(intervals: Iterable<Interval<Date, unknown>>): number {
  let total = 0;
  for (const [start, stop] of intervals) {
    total += (stop.getTime() - start.getTime()) / 3_600_000;
  }
  return total;
}

/**
 * reduce(Intervals.__and__, sets): the common part of every set, with the
 * records of the left operand. An empty input gives an empty set; Odoo's
 * reduce without an initializer raises TypeError, and every caller guards
 * against an empty collection before folding.
 */
export function intersectAll(sets: Iterable<Intervals<Date, unknown>>): Intervals<Date, unknown> {
  let result: Intervals<Date, unknown> | null = null;
  for (const set of sets) {
    result = result === null ? set : result.intersection(set);
  }
  return result ?? new Intervals<Date, unknown>();
}
