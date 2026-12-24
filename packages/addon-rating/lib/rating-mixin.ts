// Port of the pure parts of addons/rating/models/rating_mixin.py (pinned
// 67611077d3ee): the last-value/stat/satisfaction computes over read_group
// rows, the average search decision, the write side-effect plan, the rating
// domain and the repartition/grade/stats helpers. SQL `_read_group`, the ORM
// fields and the DML stay with the caller.

import { floatCompare, floatRound } from './float-utils';
import {
  OPERATOR_MAPPING,
  RATING_LIMIT_MIN,
  ratingAvgToText,
  ratingToGrade,
  type RatingText,
} from './rating-data';

/** One rating.rating row as the mixin aggregates read it. */
export interface RatingRow {
  readonly resId: number;
  readonly rating: number;
  readonly consumed?: boolean;
  /** Odoo datetime string; lexicographic order is chronological. */
  readonly writeDate?: string;
  readonly id?: number;
}

/** A `[field, operator, value]` leaf of an Odoo domain. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** `_rating_domain` (rating_mixin.py:116-120). */
export function ratingDomain(resModel: string, resIds: readonly number[]): readonly DomainLeaf[] {
  return [
    ['res_model', '=', resModel],
    ['res_id', 'in', [...resIds]],
    ['consumed', '=', true],
  ];
}

export interface RatingStats {
  readonly ratingCount: number;
  readonly ratingAvg: number;
}

function isNewerRating(candidate: RatingRow, current: RatingRow): boolean {
  const candidateDate = candidate.writeDate ?? '';
  const currentDate = current.writeDate ?? '';
  if (candidateDate !== currentDate) return candidateDate > currentDate;
  return (candidate.id ?? 0) > (current.id ?? 0);
}

/**
 * `_compute_rating_last_value` (rating_mixin.py:29-49): per record, the rating of
 * the latest consumed rating by write_date desc, id desc, else 0.
 */
export function computeRatingLastValue(
  recordIds: readonly number[],
  ratings: readonly RatingRow[],
): Map<number, number> {
  const latest = new Map<number, RatingRow>();
  for (const rating of ratings) {
    if (!rating.consumed) continue;
    const current = latest.get(rating.resId);
    if (!current || isNewerRating(rating, current)) latest.set(rating.resId, rating);
  }
  const values = new Map<number, number>();
  for (const recordId of recordIds) values.set(recordId, latest.get(recordId)?.rating ?? 0);
  return values;
}

/**
 * `_compute_rating_stats` (rating_mixin.py:52-59): count and average of the
 * consumed ratings of at least 1, per record.
 */
export function computeRatingStats(
  recordIds: readonly number[],
  ratings: readonly RatingRow[],
): Map<number, RatingStats> {
  const aggregates = new Map<number, { count: number; sum: number }>();
  for (const row of ratings) {
    if (!row.consumed || row.rating < RATING_LIMIT_MIN) continue;
    const aggregate = aggregates.get(row.resId) ?? { count: 0, sum: 0 };
    aggregate.count += 1;
    aggregate.sum += row.rating;
    aggregates.set(row.resId, aggregate);
  }
  const stats = new Map<number, RatingStats>();
  for (const recordId of recordIds) {
    const aggregate = aggregates.get(recordId);
    stats.set(recordId, {
      ratingCount: aggregate?.count ?? 0,
      ratingAvg: aggregate ? aggregate.sum / aggregate.count : 0,
    });
  }
  return stats;
}

/**
 * `_search_rating_avg` (rating_mixin.py:61-73): the record ids whose average
 * satisfies the operator at two decimals. `null` is Odoo's NotImplemented for
 * an unknown operator; the read_group stays with the caller.
 */
export function searchRatingAvg(
  operator: string,
  value: number,
  avgByResId: ReadonlyMap<number, number>,
): number[] | null {
  const op = OPERATOR_MAPPING[operator];
  if (!op) return null;
  const resIds: number[] = [];
  for (const [resId, ratingAvg] of avgByResId) {
    if (op(floatCompare(ratingAvg, value, 2), 0)) resIds.push(resId);
  }
  return resIds;
}

/** `_compute_rating_avg_text` (rating_mixin.py:76-78). */
export function computeRatingAvgText(ratingAvg: number): RatingText {
  return ratingAvgToText(ratingAvg);
}

export interface RatingCountRow {
  readonly resId: number;
  readonly rating: number;
  readonly count: number;
}

/**
 * `_compute_rating_satisfaction` (rating_mixin.py:81-97): happy ratings over all
 * rated ones, as a percentage; -1 when a record has no rating.
 */
export function computeRatingSatisfaction(
  recordIds: readonly number[],
  rows: readonly RatingCountRow[],
): Map<number, number> {
  const gradesByRecord = new Map<number, { great: number; okay: number; bad: number }>();
  for (const recordId of recordIds) gradesByRecord.set(recordId, { great: 0, okay: 0, bad: 0 });
  for (const row of rows) {
    const grades = gradesByRecord.get(row.resId);
    if (!grades) throw new RangeError(`Unknown record id ${row.resId}`);
    grades[ratingToGrade(row.rating)] += row.count;
  }
  const percentages = new Map<number, number>();
  for (const recordId of recordIds) {
    const grades = gradesByRecord.get(recordId)!;
    const gradeCount = grades.great + grades.okay + grades.bad;
    percentages.set(recordId, gradeCount ? (grades.great * 100) / gradeCount : -1);
  }
  return percentages;
}

export interface RatingWritePlan {
  /** Recompute rating.rating.res_name for the record's ratings. */
  readonly recomputeResName: boolean;
  /** Write parent_res_id on the record's ratings. */
  readonly updateParentResId: boolean;
}

/**
 * `write` side effects (rating_mixin.py:99-110): a write on the record name
 * recomputes the ratings res_name, a write on the parent field updates their
 * parent_res_id.
 */
export function planRatingMixinWrite(
  values: readonly string[],
  recName: string,
  parentFieldName: string | null,
): RatingWritePlan {
  return {
    recomputeResName: values.includes(recName),
    updateParentResId: parentFieldName !== null && values.includes(parentFieldName),
  };
}

/** `_rating_get_parent_field_name` (rating_mixin.py:112-114): no parent by default. */
export function defaultRatingParentFieldName(): string | null {
  return null;
}

export interface RatingGroupRow {
  readonly rating: number;
  readonly count: number;
}

export interface RatingRepartitionStats {
  readonly repartition: Map<number, number>;
  readonly avg: number;
  readonly total: number;
}

/**
 * `_rating_get_repartition` (rating_mixin.py:122-151): the count per rating value
 * (1-5 initialized, values rounded to one decimal), optionally with avg/total.
 * The domain filter stays with the caller: `rows` are already grouped.
 */
export function getRatingRepartition(rows: readonly RatingGroupRow[]): Map<number, number>;
export function getRatingRepartition(
  rows: readonly RatingGroupRow[],
  addStats: true,
): RatingRepartitionStats;
export function getRatingRepartition(
  rows: readonly RatingGroupRow[],
  addStats = false,
): Map<number, number> | RatingRepartitionStats {
  const values = new Map<number, number>();
  for (let value = 1; value <= 5; value += 1) values.set(value, 0);
  for (const row of rows) {
    const rounded = floatRound(row.rating, 1);
    values.set(rounded, (values.get(rounded) ?? 0) + row.count);
  }
  if (!addStats) return values;
  let ratingNumber = 0;
  for (const count of values.values()) ratingNumber += count;
  let weighted = 0;
  for (const [key, count] of values) weighted += key * count;
  return {
    repartition: values,
    avg: ratingNumber > 0 ? weighted / ratingNumber : 0,
    total: rows.reduce((sum, row) => sum + row.count, 0),
  };
}

export interface RatingGrades {
  readonly great: number;
  readonly okay: number;
  readonly bad: number;
}

/** `rating_get_grades` (rating_mixin.py:153-173): the repartition grouped by grade. */
export function getRatingGrades(repartition: ReadonlyMap<number, number>): RatingGrades {
  const grades: { great: number; okay: number; bad: number } = { great: 0, okay: 0, bad: 0 };
  for (const [key, count] of repartition) grades[ratingToGrade(key)] += count;
  return grades;
}

export interface RatingStatistics {
  readonly avg: number;
  readonly total: number;
  readonly percent: Map<number, number>;
}

/** `rating_get_stats` (rating_mixin.py:175-193): the repartition as percentages. */
export function getRatingStats(rows: readonly RatingGroupRow[]): RatingStatistics {
  const data = getRatingRepartition(rows, true);
  const percent = new Map<number, number>();
  for (let rate = 1; rate <= 5; rate += 1) percent.set(rate, 0);
  for (const [rate, count] of data.repartition) {
    percent.set(rate, data.total > 0 ? (count * 100) / data.total : 0);
  }
  return { avg: data.avg, total: data.total, percent };
}

export interface RecordRatingStats {
  readonly total: number;
  readonly avg: number;
  readonly percent: Map<number, number>;
}

/**
 * `_rating_get_stats_per_record` (rating_mixin.py:195-235): per record total,
 * average and percentage per rating value. Rows are `res_id, rating, __count`
 * read_group rows already filtered on the rating domain.
 */
export function getRatingStatsPerRecord(
  recordIds: readonly number[],
  rows: readonly RatingCountRow[],
): Map<number, RecordRatingStats> {
  const accumulators = new Map<
    number,
    { total: number; weightedSum: number; counts: Map<number, number> }
  >();
  for (const recordId of recordIds) {
    accumulators.set(recordId, { total: 0, weightedSum: 0, counts: new Map() });
  }
  for (const row of rows) {
    const stats = accumulators.get(row.resId);
    if (!stats) throw new RangeError(`Unknown record id ${row.resId}`);
    stats.total += row.count;
    stats.weightedSum += row.rating * row.count;
    const key = Math.trunc(row.rating);
    stats.counts.set(key, (stats.counts.get(key) ?? 0) + row.count);
  }
  const result = new Map<number, RecordRatingStats>();
  for (const [recordId, stats] of accumulators) {
    const avg = stats.total > 0 ? stats.weightedSum / stats.total : 0;
    const percent = new Map<number, number>();
    for (let rate = 1; rate <= 5; rate += 1) {
      percent.set(
        rate,
        stats.total > 0 ? ((stats.counts.get(rate) ?? 0) * 100) / stats.total : 0.0,
      );
    }
    result.set(recordId, { total: stats.total, avg, percent });
  }
  return result;
}

/** `_allow_publish_rating_stats` (rating_mixin.py:238-240): false by default. */
export function allowPublishRatingStats(): boolean {
  return false;
}
