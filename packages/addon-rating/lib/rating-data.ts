// Port of addons/rating/models/rating_data.py (pinned 67611077d3ee): the
// rating constants, the 0-5 assertion and the value-to-text/grade/threshold
// mappings. `OPMAP` is SQL(`in`/`<`/...) for the search domain and stays with
// the ORM.

import { floatCompare } from './float-utils';

export const RATING_AVG_TOP = 3.66;
export const RATING_AVG_OK = 2.33;
export const RATING_AVG_MIN = 1;

export const RATING_LIMIT_SATISFIED = 4;
export const RATING_LIMIT_OK = 3;
export const RATING_LIMIT_MIN = 1;
export const RATING_HAPPY_VALUE = 5;
export const RATING_NEUTRAL_VALUE = 3;
export const RATING_UNHAPPY_VALUE = 1;
export const RATING_NONE_VALUE = 0;

/** The `rating` selection of rating.rating and the mixins. */
export const RATING_TEXT = [
  ['top', 'Happy'],
  ['ok', 'Neutral'],
  ['ko', 'Unhappy'],
  ['none', 'Not Rated yet'],
] as const;

export type RatingText = (typeof RATING_TEXT)[number][0];
export type RatingGrade = 'great' | 'okay' | 'bad';

/**
 * `_rating_avg_to_text` (rating_data.py:45-52): the average text, compared at
 * two decimals against 3.66 / 2.33 / 1.
 */
export function ratingAvgToText(ratingAvg: number): RatingText {
  if (floatCompare(ratingAvg, RATING_AVG_TOP, 2) >= 0) return 'top';
  if (floatCompare(ratingAvg, RATING_AVG_OK, 2) >= 0) return 'ok';
  if (floatCompare(ratingAvg, RATING_AVG_MIN, 2) >= 0) return 'ko';
  return 'none';
}

/**
 * `_rating_assert_value` (rating_data.py:54-55): Odoo asserts the value is
 * within 0-5. The port throws a RangeError instead of a Python AssertionError.
 */
export function ratingAssertValue(ratingValue: number): void {
  if (!(RATING_NONE_VALUE <= ratingValue && ratingValue <= RATING_HAPPY_VALUE)) {
    throw new RangeError(
      `Rating value should be between ${RATING_NONE_VALUE} and ${RATING_HAPPY_VALUE} (received ${ratingValue}).`,
    );
  }
}

/** `_rating_to_grade` (rating_data.py:57-64): great >= 4, okay >= 3, else bad. */
export function ratingToGrade(ratingValue: number): RatingGrade {
  ratingAssertValue(ratingValue);
  if (ratingValue >= RATING_LIMIT_SATISFIED) return 'great';
  if (ratingValue >= RATING_LIMIT_OK) return 'okay';
  return 'bad';
}

/** `_rating_to_text` (rating_data.py:66-75): top >= 4, ok >= 3, ko >= 1. */
export function ratingToText(ratingValue: number): RatingText {
  ratingAssertValue(ratingValue);
  if (ratingValue >= RATING_LIMIT_SATISFIED) return 'top';
  if (ratingValue >= RATING_LIMIT_OK) return 'ok';
  if (ratingValue >= RATING_LIMIT_MIN) return 'ko';
  return 'none';
}

/** `_rating_to_threshold` (rating_data.py:77-86): the 0-1-3-5 image buckets. */
export function ratingToThreshold(ratingValue: number): number {
  ratingAssertValue(ratingValue);
  if (ratingValue >= RATING_LIMIT_SATISFIED) return RATING_HAPPY_VALUE;
  if (ratingValue >= RATING_LIMIT_OK) return RATING_NEUTRAL_VALUE;
  if (ratingValue >= RATING_LIMIT_MIN) return RATING_UNHAPPY_VALUE;
  return RATING_NONE_VALUE;
}

export type RatingOperator = (elem: number, container: number | readonly number[]) => boolean;

function isIn(container: number | readonly number[], elem: number): boolean {
  if (typeof container === 'number') {
    throw new TypeError("argument of type 'number' is not iterable");
  }
  return container.includes(elem);
}

/** `OPERATOR_MAPPING` (rating_data.py:28-34): the search operators the mixins accept. */
export const OPERATOR_MAPPING: Record<string, RatingOperator> = {
  in: (elem, container) => isIn(container, elem),
  'not in': (elem, container) => !isIn(container, elem),
  '<': (elem, container) => elem < (container as number),
  '<=': (elem, container) => elem <= (container as number),
  '>': (elem, container) => elem > (container as number),
  '>=': (elem, container) => elem >= (container as number),
};
