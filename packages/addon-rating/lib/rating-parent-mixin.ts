// Port of the pure parts of addons/rating/models/rating_parent_mixin.py
// (pinned 67611077d3ee): the satisfaction compute over read_group rows, the
// average search (shared with rating.mixin) and the satisfaction-days date
// bound. The ORM fields, `_read_group` and the DML stay with the caller.

import { ratingToGrade } from './rating-data';
import { searchRatingAvg } from './rating-mixin';

/** `_rating_satisfaction_days` (rating_parent_mixin.py:15): no day limit by default. */
export const DEFAULT_RATING_SATISFACTION_DAYS: number | null = null;

/** One grouped rating row of a parent: `parent_res_id, rating, __count`. */
export interface ParentRatingRow {
  readonly parentResId: number;
  readonly rating: number;
  readonly count: number;
}

export interface ParentRatingValues {
  readonly ratingCount: number;
  readonly ratingPercentageSatisfaction: number;
  readonly ratingAvg: number;
  readonly ratingAvgPercentage: number;
}

/**
 * `_compute_rating_percentage_satisfaction` (rating_parent_mixin.py:31-55): per
 * parent the rating count, happy percentage (-1 without ratings), average and
 * average over 5.
 */
export function computeRatingPercentageSatisfaction(
  recordIds: readonly number[],
  rows: readonly ParentRatingRow[],
): Map<number, ParentRatingValues> {
  const gradesByParent = new Map<number, { great: number; okay: number; bad: number }>();
  for (const recordId of recordIds) {
    gradesByParent.set(recordId, { great: 0, okay: 0, bad: 0 });
  }
  const scoresByParent = new Map<number, number>();
  for (const row of rows) {
    const grades = gradesByParent.get(row.parentResId);
    if (!grades) throw new RangeError(`Unknown parent id ${row.parentResId}`);
    grades[ratingToGrade(row.rating)] += row.count;
    scoresByParent.set(
      row.parentResId,
      (scoresByParent.get(row.parentResId) ?? 0) + row.rating * row.count,
    );
  }
  const result = new Map<number, ParentRatingValues>();
  for (const recordId of recordIds) {
    const grades = gradesByParent.get(recordId)!;
    const ratingCount = grades.great + grades.okay + grades.bad;
    const ratingAvg = ratingCount ? (scoresByParent.get(recordId) ?? 0) / ratingCount : 0;
    result.set(recordId, {
      ratingCount,
      ratingPercentageSatisfaction: ratingCount ? (grades.great * 100) / ratingCount : -1,
      ratingAvg,
      ratingAvgPercentage: ratingAvg / 5,
    });
  }
  return result;
}

/**
 * `_search_rating_avg` (rating_parent_mixin.py:57-73): the same operator
 * decision as rating.mixin, applied to parent averages.
 */
export function searchParentRatingAvg(
  operator: string,
  value: number,
  avgByParentId: ReadonlyMap<number, number>,
): number[] | null {
  return searchRatingAvg(operator, value, avgByParentId);
}

/** Odoo's Datetime string form: UTC `YYYY-MM-DD HH:MM:SS`. */
function formatDateTime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return (
    `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ` +
    `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`
  );
}

/**
 * The optional `write_date >= ...` bound of both the parent compute and search
 * (rating_parent_mixin.py:33-35, 61-63): `_rating_satisfaction_days` days
 * before now, as an Odoo datetime string, or null when not configured.
 */
export function ratingSatisfactionMinDate(
  now: Date,
  satisfactionDays: number | null,
): string | null {
  if (!satisfactionDays) return null;
  return formatDateTime(new Date(now.getTime() - satisfactionDays * 24 * 60 * 60 * 1000));
}
