// Companion helpers of the interval engine.
// Source: odoo-old/odoo/tools/intervals.py:173-210.

import { Intervals, compareNatural } from './intervals';
import type { Compare } from './intervals';

/**
 * Odoo's `intervals_overlap` (intervals.py:173-184): whether two non-zero
 * intervals intersect. Touching intervals (one stops where the next starts)
 * do not overlap.
 */
export function intervalsOverlap<T>(
  intervalA: readonly [T, T],
  intervalB: readonly [T, T],
  compare: Compare<T> = (left, right) => compareNatural(left, right),
): boolean {
  const [startA, stopA] = intervalA;
  const [startB, stopB] = intervalB;
  return compare(startA, stopB) < 0 && compare(stopA, startB) > 0;
}

/**
 * Odoo's `invert_intervals` (intervals.py:187-210): the gaps between the
 * given intervals inside [firstStart, lastStop], contiguous gaps united.
 */
export function invertIntervals<T>(
  intervals: Iterable<readonly [T, T]>,
  firstStart: T,
  lastStop: T,
  compare: Compare<T> = (left, right) => compareNatural(left, right),
): [T, T][] {
  const items: [T, T][] = [];
  let previousStop = firstStart;
  const sorted = [...intervals].sort(
    (left, right) => compare(left[0], right[0]) || compare(left[1], right[1]),
  );
  for (const [start, stop] of sorted) {
    if (compare(start, lastStop) > 0) break;
    if (compare(previousStop, start) < 0) items.push([previousStop, start]);
    previousStop = compare(previousStop, stop) > 0 ? previousStop : stop;
    if (compare(stop, lastStop) >= 0) break;
  }
  if (compare(previousStop, lastStop) < 0) items.push([previousStop, lastStop]);
  const merged = new Intervals<T, null>(
    items.map(([start, stop]) => [start, stop, null] as const),
    { compare, mergeRecords: () => null },
  );
  return [...merged].map(([start, stop]) => [start, stop]);
}
