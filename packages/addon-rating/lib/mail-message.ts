// Port of the pure parts of addons/rating/models/mail_message.py (pinned
// 67611077d3ee): the rating_id/rating_value computes, the rating_value search
// domain decision and the empty-domain extension. `Store` payloads, the search
// SQL and the ORM fields stay with the caller.

import type { DomainLeaf } from './rating-mixin';

/** One rating linked to a message, as the computes read it. */
export interface MessageRating {
  readonly id: number;
  readonly rating: number;
  readonly consumed?: boolean;
  readonly createDate?: string;
}

/**
 * `_compute_rating_id` (mail_message.py:17-22): the latest consumed rating by
 * create_date descending (the sort is stable, ties keep the record order).
 */
export function computeRatingId(ratings: readonly MessageRating[]): number | null {
  const consumed = ratings.filter((rating) => rating.consumed);
  consumed.sort((a, b) => {
    const aDate = a.createDate ?? '';
    const bDate = b.createDate ?? '';
    if (aDate === bDate) return 0;
    return aDate > bDate ? -1 : 1;
  });
  return consumed[0]?.id ?? null;
}

/** `_compute_rating_value` (mail_message.py:24-27): the rating value, else 0. */
export function computeRatingValue(
  ratingId: { readonly rating: number } | null | undefined,
): number {
  return ratingId?.rating ?? 0.0;
}

/** `Domain.NEGATIVE_OPERATORS` (odoo/orm/domains.py:126-135). */
export const NEGATIVE_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

export interface RatingValueAnyDomain {
  readonly field: 'rating_ids';
  readonly operator: 'any!';
  readonly condition: readonly DomainLeaf[];
}

export interface RatingValueOrDomain {
  readonly or: readonly [RatingValueAnyDomain, DomainLeaf];
}

export type RatingValueSearchDomain = RatingValueAnyDomain | RatingValueOrDomain;

/**
 * `_search_rating_value` (mail_message.py:29-39): a `rating_ids any!` domain,
 * ORed with "no rating" when searching `in` a list containing 0. Negative
 * operators return null (Odoo NotImplemented); the SQL translation is the
 * caller's.
 */
export function searchRatingValue(
  operator: string,
  operand: unknown,
): RatingValueSearchDomain | null {
  if (NEGATIVE_OPERATORS.has(operator)) return null;
  const anyDomain: RatingValueAnyDomain = {
    field: 'rating_ids',
    operator: 'any!',
    condition: [
      ['consumed', '=', true],
      ['rating', operator, operand],
    ],
  };
  if (operator === 'in' && (operand as readonly unknown[]).includes(0)) {
    return { or: [anyDomain, ['rating_ids', '=', false]] };
  }
  return anyDomain;
}

/** `_get_empty_domain` (mail_message.py:70-71): the parent domain plus rating_value = 0. */
export function getEmptyDomain(parent: readonly DomainLeaf[] = []): readonly DomainLeaf[] {
  return [...parent, ['rating_value', '=', 0]];
}
