// Port of the pure parts of addons/rating/models/mail_thread.py (pinned
// 67611077d3ee): the message-ignore/parameter sets, the operator/customer
// partner selection, the access-token plan, the rating_apply checks, values,
// body, scheduled date and message plan, and the message create/update rating
// plans. Email sending, the chatter, sudo and DML stay with the caller.

import { RatingError } from './errors';

/** `_rating_apply_get_default_subtype_id` (mail_thread.py:31-32). */
export const RATING_APPLY_DEFAULT_SUBTYPE_XMLID = 'mail.mt_comment';

/** The delay of `notify_delay_send` in `rating_apply` (mail_thread.py:137-140). */
export const RATING_NOTIFY_DELAY_HOURS = 2;

/** `_get_message_create_ignore_field_names` (mail_thread.py:25-27): plus rating_id. */
export function getMessageCreateIgnoreFieldNames(base: Iterable<string>): Set<string> {
  return new Set([...base, 'rating_id']);
}

/** `_rating_get_operator` (mail_thread.py:34-41): the rated user's partner, else none. */
export function getRatingOperator(input: {
  readonly hasUserIdField?: boolean;
  readonly userIdPartnerId?: number | null;
}): number | null {
  if (input.hasUserIdField && input.userIdPartnerId) return input.userIdPartnerId;
  return null;
}

/** `_rating_get_partner` (mail_thread.py:43-51): the customer, else none. */
export function getRatingPartner(input: {
  readonly hasPartnerIdField?: boolean;
  readonly partnerId?: number | null;
}): number | null {
  if (input.hasPartnerIdField && input.partnerId) return input.partnerId;
  return null;
}

export interface ExistingRating {
  readonly id: number;
  readonly partnerId: number | null;
  readonly consumed: boolean;
}

export interface RatingAccessTokenPlan {
  /** The first unconsumed rating of the partner, in the given record order. */
  readonly existingRatingId: number | null;
  /** Values of the rating created when none exists; its token is the field default. */
  readonly createValues: {
    readonly partnerId: number;
    readonly ratedPartnerId: number | null;
    readonly resModel: string;
    readonly resId: number;
    readonly isInternal: false;
  } | null;
}

/**
 * `_rating_get_access_token` (mail_thread.py:55-79): reuse the partner's first
 * unconsumed rating, else plan a new one. The access check, sudo, ir.model id
 * and create stay with the caller.
 */
export function planRatingAccessToken(input: {
  readonly partnerId: number;
  readonly ratedPartnerId: number | null;
  readonly resModel: string;
  readonly resId: number;
  readonly existingRatings: readonly ExistingRating[];
}): RatingAccessTokenPlan {
  const existing = input.existingRatings.find(
    (rating) => rating.partnerId === input.partnerId && !rating.consumed,
  );
  if (existing) return { existingRatingId: existing.id, createValues: null };
  return {
    existingRatingId: null,
    createValues: {
      partnerId: input.partnerId,
      ratedPartnerId: input.ratedPartnerId,
      resModel: input.resModel,
      resId: input.resId,
      isInternal: false,
    },
  };
}

/**
 * The rate check of `rating_apply` (mail_thread.py:122-123): 0-5 inclusive.
 * Odoo raises ValueError; the port raises RatingError.
 */
export function checkRatingApplyRate(rate: number): void {
  if (rate < 0 || rate > 5) {
    throw new RatingError(
      'invalid-rate',
      `Wrong rating value. A rate should be between 0 and 5 (received ${Math.trunc(rate)}).`,
    );
  }
}

/** The token/rating check of `rating_apply` (mail_thread.py:126-127). */
export function checkRatingApplyTarget(ratingId: number | null | undefined): void {
  if (ratingId === null || ratingId === undefined) {
    throw new RatingError('invalid-token', 'Invalid token or rating.');
  }
}

export interface RatingApplyValues {
  readonly rating: number;
  readonly feedback: string | null;
  readonly consumed: true;
}

/** The write of `rating_apply` (mail_thread.py:129). */
export function ratingApplyValues(rate: number, feedback: string | null = null): RatingApplyValues {
  return { rating: rate, feedback, consumed: true };
}

/**
 * The rating body of `rating_apply` (mail_thread.py:141-145): the rating image,
 * its alt text and the HTML feedback.
 */
export function buildRatingBody(input: {
  readonly ratingImageUrl: string;
  readonly rate: number;
  readonly feedbackHtml: string;
}): string {
  return (
    `<img src='${input.ratingImageUrl}' alt=':${input.rate}/5' ` +
    `style='width:18px;height:18px;float:left;margin-right: 5px;'/>${input.feedbackHtml}`
  );
}

/** `scheduled_datetime` of `rating_apply` (mail_thread.py:137-140). */
export function computeScheduledDate(now: Date, notifyDelaySend: boolean): Date | null {
  if (!notifyDelaySend) return null;
  return new Date(now.getTime() + RATING_NOTIFY_DELAY_HOURS * 60 * 60 * 1000);
}

export type RatingApplySubtype =
  | { readonly kind: 'default' }
  | { readonly kind: 'xmlid'; readonly xmlid: string };

export type RatingApplyMessagePlan =
  | {
      readonly mode: 'update';
      readonly messageId: number;
      readonly body: string;
      readonly scheduledDate: Date | null;
    }
  | {
      readonly mode: 'post';
      readonly body: string;
      readonly scheduledDate: Date | null;
      readonly authorId: number | null;
      readonly ratingId: number;
      readonly subtype: RatingApplySubtype;
    };

/**
 * The message decision of `rating_apply` (mail_thread.py:130-163): update the
 * rating's existing message, else post a new one. A given subtype_xmlid is
 * passed as xmlid (with subtype_id False); without it the default subtype is
 * resolved by the caller.
 */
export function planRatingApplyMessage(input: {
  readonly messageId?: number | null;
  readonly subtypeXmlid?: string | null;
  readonly notifyDelaySend: boolean;
  readonly now: Date;
  readonly ratingImageUrl: string;
  readonly rate: number;
  readonly feedbackHtml: string;
  readonly partnerId: number | null;
  readonly ratingId: number;
}): RatingApplyMessagePlan {
  const body = buildRatingBody(input);
  const scheduledDate = computeScheduledDate(input.now, input.notifyDelaySend);
  if (input.messageId) {
    return { mode: 'update', messageId: input.messageId, body, scheduledDate };
  }
  return {
    mode: 'post',
    body,
    scheduledDate,
    authorId: input.partnerId || null,
    ratingId: input.ratingId,
    subtype: input.subtypeXmlid
      ? { kind: 'xmlid', xmlid: input.subtypeXmlid }
      : { kind: 'default' },
  };
}

/** `_get_allowed_message_params` (mail_thread.py:208-209): plus rating_value. */
export function getAllowedMessageParams(base: Iterable<string>): Set<string> {
  return new Set([...base, 'rating_value']);
}
