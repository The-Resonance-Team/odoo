// Pure ports of the portal_rating mail.message extensions.
// Source: odoo-old/addons/portal_rating/models/mail_message.py (pinned
// 67611077d3ee)
//   _portal_get_default_format_properties_names :12-24
//   _portal_message_format                      :26-60
//   _portal_message_format_rating               :62-79
// The ORM reads, sudo(), rating_get_stats() call, format_datetime() and the
// record browse stay in the caller.

/** Properties added by portal_rating when rating info is requested (mail_message.py:22-24). */
export const PORTAL_RATING_FORMAT_PROPERTIES = ['rating', 'rating_value'] as const;

/**
 * `_portal_get_default_format_properties_names` (mail_message.py:12-24): when
 * `options.ratingInclude` is true, add `rating` and `rating_value` to the
 * base portal formatting properties. Returns a new Set; the base is not
 * mutated.
 */
export function computePortalRatingFormatPropertiesNames(
  base: ReadonlySet<string>,
  options?: { readonly ratingInclude?: boolean },
): Set<string> {
  const propertiesNames = new Set(base);
  if (options?.ratingInclude) {
    propertiesNames.add('rating');
    propertiesNames.add('rating_value');
  }
  return propertiesNames;
}

/** Raw rating fields read by `_portal_message_format` (mail_message.py:37-41). */
export interface PublisherRatingInput {
  readonly id: number;
  readonly publisherComment: string | null | false;
  readonly publisherId: number | null;
  readonly publisherName: string;
  /** The already-formatted datetime (Odoo formats via `format_datetime`). */
  readonly publisherDatetimeFormatted: string;
}

/** The formatted publisher-rating shape returned to the frontend (mail_message.py:73-79). */
export interface FormattedPublisherRating {
  readonly id: number;
  readonly publisher_avatar: string;
  readonly publisher_comment: string;
  readonly publisher_datetime: string;
  readonly publisher_id: number | false;
  readonly publisher_name: string;
}

/**
 * `_portal_message_format_rating` (mail_message.py:62-79): format a rating's
 * publisher comment for frontend display. The avatar URL is derived from the
 * publisher partner id; missing comment becomes `''`; the datetime is the
 * caller-formatted value.
 */
export function formatPublisherRating(input: PublisherRatingInput): FormattedPublisherRating {
  const publisherId = input.publisherId ?? null;
  return {
    id: input.id,
    publisher_avatar: publisherId ? `/web/image/res.partner/${publisherId}/avatar_128/50x50` : '',
    publisher_comment: input.publisherComment || '',
    publisher_datetime: input.publisherDatetimeFormatted,
    publisher_id: publisherId === null ? false : publisherId,
    publisher_name: input.publisherName || '',
  };
}

/** Minimal message identity needed to merge rating info (mail_message.py:51-57). */
export interface PortalRatingMessageRef {
  readonly id: number;
  readonly model: string;
  readonly resId: number;
}

function recordKey(model: string, resId: number): string {
  return `${model}:${resId}`;
}

/**
 * `_portal_message_format` (mail_message.py:26-60), pure merge part: when
 * `rating` is in the requested properties, attach `rating_id` (the formatted
 * publisher rating, or `{}` when none) to each message value, and attach
 * `rating_stats` when the record exposes rating stats (the caller supplies
 * stats only for records that have `rating_get_stats`).
 *
 * Returns the original list unchanged when `rating` is not requested. The
 * input value objects are not mutated.
 */
export function applyPortalRatingToMessageValues(
  messages: readonly PortalRatingMessageRef[],
  valuesList: readonly Record<string, unknown>[],
  propertiesNames: ReadonlySet<string>,
  ratingsByMessageId: ReadonlyMap<number, FormattedPublisherRating>,
  ratingStatsByRecord?: ReadonlyMap<string, Record<string, unknown>>,
): Record<string, unknown>[] {
  if (!propertiesNames.has('rating')) {
    return [...valuesList];
  }
  return messages.map((message, index) => {
    const values: Record<string, unknown> = { ...(valuesList[index] ?? {}) };
    values['rating_id'] = ratingsByMessageId.get(message.id) ?? {};
    const key = recordKey(message.model, message.resId);
    if (ratingStatsByRecord?.has(key)) {
      values['rating_stats'] = ratingStatsByRecord.get(key);
    }
    return values;
  });
}
