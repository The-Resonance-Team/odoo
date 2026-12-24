// Port of the pure parts of addons/rating/models/rating.py (pinned
// 67611077d3ee): res_name/resource_ref/parent_ref/parent_res_name computes,
// the image filename and URL, the 0-5 constraint, the parent-data decision of
// create/write and the reset/action values. The ORM fields, ir.model lookups,
// binary image loading, chatter unlink and DML stay with the caller.

import { ratingToText, ratingToThreshold, type RatingText } from './rating-data';

/** `_store_rating_fields` (rating.py:210-211): the fields stored for the mail UI. */
export const RATING_STORE_FIELDS = ['rating', 'rating_image_url', 'rating_text'] as const;

/** `_rating_range` constraint message (rating.py:56-59). */
export const RATING_RANGE_ERROR = 'Rating should be between 0 and 5';

/** Python renders a falsy field value inside an f-string as `False`. */
function pythonValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'False';
  return String(value);
}

/** `_default_access_token` (rating.py:17-19): `uuid.uuid4().hex`. */
export function defaultAccessToken(): string {
  return crypto.randomUUID().replaceAll('-', '');
}

export interface ResourceNameInput {
  readonly resModel?: string | null;
  readonly resId?: number | null;
  readonly displayName?: string | null;
}

/**
 * `_compute_res_name` (rating.py:64-71): the display name of the linked record,
 * else `{res_model}/{res_id}`.
 */
export function computeResName(input: ResourceNameInput): string {
  let name: string | null = null;
  if (input.resModel && input.resId) {
    name = input.displayName ?? null;
  }
  return name || `${pythonValue(input.resModel)}/${pythonValue(input.resId)}`;
}

export interface ResourceRefInput extends ResourceNameInput {
  /** `rating.res_model in self.env` */
  readonly modelInEnv?: boolean;
}

/**
 * `_compute_resource_ref` (rating.py:73-79): `{model},{id or 0}` when the model
 * is registered in the environment, else nothing.
 */
export function computeResourceRef(input: ResourceRefInput): string | null {
  if (input.resModel && input.modelInEnv) {
    return `${input.resModel},${input.resId || 0}`;
  }
  return null;
}

export interface ParentResourceInput {
  readonly parentResModel?: string | null;
  readonly parentResId?: number | null;
  readonly parentDisplayName?: string | null;
  readonly modelInEnv?: boolean;
}

/** `_compute_parent_ref` (rating.py:81-87): same decision on the parent fields. */
export function computeParentRef(input: ParentResourceInput): string | null {
  if (input.parentResModel && input.modelInEnv) {
    return `${input.parentResModel},${input.parentResId || 0}`;
  }
  return null;
}

/**
 * `_compute_parent_res_name` (rating.py:89-96): the parent display name with
 * the same `{model}/{id}` fallback, or nothing when the parent is not set.
 */
export function computeParentResName(input: ParentResourceInput): string | null {
  let name: string | null = null;
  if (input.parentResModel && input.parentResId) {
    name = input.parentDisplayName ?? null;
    name = name || `${input.parentResModel}/${input.parentResId}`;
  }
  return name;
}

/** `_get_rating_image_filename` (rating.py:98-100): `rating_{threshold}.png`. */
export function getRatingImageFilename(ratingValue: number): string {
  return `rating_${ratingToThreshold(ratingValue)}.png`;
}

/**
 * `_compute_rating_image` (rating.py:102-113), URL half: the static image path.
 * Reading the image bytes through `file_open` stays with the caller.
 */
export function computeRatingImageUrl(ratingValue: number): string {
  return `/rating/static/src/img/${getRatingImageFilename(ratingValue)}`;
}

/** `_compute_rating_text` (rating.py:115-118). */
export function computeRatingText(ratingValue: number): RatingText {
  return ratingToText(ratingValue);
}

/** `_rating_range` (rating.py:56-59): null when the value is valid, else the message. */
export function checkRatingRange(ratingValue: number): string | null {
  return ratingValue >= 0 && ratingValue <= 5 ? null : RATING_RANGE_ERROR;
}

export interface ParentDataInput {
  /** `hasattr(record, '_rating_get_parent_field_name')` */
  readonly hasRatingParentFieldName: boolean;
  readonly parentFieldName?: string | null;
  readonly parentResModelId?: number | null;
  readonly parentResId?: number | null;
}

export interface ParentData {
  readonly parentResModelId: number | null;
  readonly parentResId: number | null;
}

/**
 * `_find_parent_data` (rating.py:145-159): when the rated record exposes a
 * parent field and that field is set, copy the parent's ir.model id and id;
 * otherwise both are empty. The browse and ir.model lookup stay with the caller.
 */
export function findParentData(input: ParentDataInput): ParentData {
  if (input.hasRatingParentFieldName && input.parentFieldName) {
    return {
      parentResModelId: input.parentResModelId ?? null,
      parentResId: input.parentResId ?? null,
    };
  }
  return { parentResModelId: null, parentResId: null };
}

/**
 * `create`/`write` rated_on stamp (rating.py:124-138): setting `rating` or
 * `feedback` stamps the current datetime.
 */
export function planRatedOn<T extends Record<string, unknown>>(
  values: T,
  now: string,
): T & { ratedOn?: string } {
  if ('rating' in values || 'feedback' in values) {
    return { ...values, ratedOn: now };
  }
  return values;
}

export interface RatingResetValues {
  readonly rating: 0;
  readonly accessToken: string;
  readonly feedback: null;
  readonly consumed: false;
}

/** `reset` (rating.py:165-172): the values written back, with a fresh token. */
export function resetRatingValues(accessToken: string): RatingResetValues {
  return { rating: 0, accessToken, feedback: null, consumed: false };
}

export interface RatedObjectAction {
  readonly type: 'ir.actions.act_window';
  readonly resModel: string;
  readonly resId: number;
  readonly views: readonly (readonly [false, 'form'])[];
}

/** `action_open_rated_object` (rating.py:174-181). */
export function openRatedObjectAction(resModel: string, resId: number): RatedObjectAction {
  return { type: 'ir.actions.act_window', resModel, resId, views: [[false, 'form']] };
}

export interface ModelRatingGroup<T> {
  readonly ratings: T[];
  readonly recordIds: number[];
}

/**
 * `_classify_by_model` (rating.py:187-208): group the ratings that have a
 * res_model and res_id by model, keeping insertion order and per-model order.
 */
export function classifyByModel<
  T extends { readonly resModel?: string | null; readonly resId?: number | null },
>(ratings: readonly T[]): Map<string, ModelRatingGroup<T>> {
  const byModel = new Map<string, ModelRatingGroup<T>>();
  for (const rating of ratings) {
    const { resModel, resId } = rating;
    if (!resModel || !resId) continue;
    const group = byModel.get(resModel) ?? { ratings: [], recordIds: [] };
    group.ratings.push(rating);
    group.recordIds.push(resId);
    byModel.set(resModel, group);
  }
  return byModel;
}
