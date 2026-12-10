// Pure port of the recurrence collision math used by the attendance overlap
// check. Source: odoo-old/addons/resource/models/utils.py (pinned
// 67611077d3ee): extended_gcd :137-158,
// get_collision_new_rucurrency :162-258.

import { addDays, compareDates, dayNumber, maxDate, minDate, toIsoDate } from './plain-date';

/** A recurrence of collisions, as `_format_attendance` describes one (:91-100). */
export interface RecurrenceNode {
  readonly ids: ReadonlySet<number>;
  /** Days between two occurrences. */
  readonly period: number;
  readonly date: Date;
  /** Excluded occurrences as YYYY-MM-DD strings. */
  readonly excludedOccurrences: ReadonlySet<string>;
  /** Last usable date; null is unbounded (Odoo's `date.max`). */
  readonly until: Date | null;
  readonly maxId: number;
}

export interface RecurrenceCollision {
  readonly period: number;
  readonly date: Date;
  readonly excludedOccurrences: ReadonlySet<string>;
  readonly until: Date | null;
}

/** Extended Euclidean algorithm (`extended_gcd`, utils.py:137-158). */
export function extendedGcd(a: number, b: number): readonly [number, number, number] {
  if (a === 0) {
    return [b, 0, 1];
  }
  const [gcd, x1, y1] = extendedGcd(b % a, a);
  return [gcd, y1 - Math.floor(b / a) * x1, x1];
}

/** Python's `%` for a positive modulus. */
function positiveModulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

/**
 * `get_collision_new_rucurrency` (utils.py:162-258): the first day on which
 * two periodic recurrences coincide, described as their merged recurrence
 * (period lcm, first common date, union of exclusions, earliest end). Returns
 * null when they can never align within their bounds.
 */
export function getCollisionNewRecurrency(
  left: RecurrenceNode,
  right: RecurrenceNode,
): RecurrenceCollision | null {
  if (!left.period || !right.period) {
    return null; // Odoo would divide by zero; non-recurring lines are not leaves.
  }
  const [gcd, x0] = extendedGcd(left.period, right.period);
  const deltaDates = dayNumber(right.date) - dayNumber(left.date);
  if (deltaDates % gcd !== 0) {
    return null;
  }

  const newPeriod = (left.period / gcd) * right.period;
  const nLeftCollide = positiveModulo(
    Math.floor((deltaDates * x0) / gcd),
    Math.floor(right.period / gcd),
  );
  let newDate = addDays(left.date, left.period * nLeftCollide);

  const startDateMax = maxDate(left.date, right.date);
  if (compareDates(newDate, startDateMax) < 0) {
    const difference = dayNumber(startDateMax) - dayNumber(newDate);
    const jumps = Math.floor((difference + newPeriod - 1) / newPeriod);
    newDate = addDays(newDate, jumps * newPeriod);
  }

  const newExcluded = new Set([...left.excludedOccurrences, ...right.excludedOccurrences]);
  const newUntil = minDate(left.until, right.until);
  while (newExcluded.has(toIsoDate(newDate))) {
    newDate = addDays(newDate, newPeriod);
  }
  if (newUntil != null && compareDates(newDate, newUntil) > 0) {
    return null;
  }

  return {
    period: newPeriod,
    date: newDate,
    excludedOccurrences: newExcluded,
    until: newUntil,
  };
}
