// Pure ports of the karma computations of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/
//   gamification_karma_tracking.py
//     _compute_gain                    :37-40
//     create                           :51-68
//     _consolidate_cron                :71-74
//   res_users.py
//     _compute_karma                   :21-46
//     create karma hook                :71-85
//     write karma hook                 :87-97
//     _add_karma                       :99-102
//     _add_karma_batch                 :104-125
//     _get_user_ids_ranked_by_karma    :127-157 (ordering only)
//     _get_tracking_karma_gain_position :159-216 (ordering only)
//
// The SQL, the ORM writes and the mail sends are out of scope; the functions
// below are the pure values and orderings those methods compute.

import { addMonths, datePart, firstDayOfMonth, lastDayOfMonth, type DateString } from './dates';

/** `_compute_gain` (gamification_karma_tracking.py:37-40). */
export function computeGain(oldValue: number | false | null | undefined, newValue: number): number {
  return newValue - (oldValue || 0);
}

export interface KarmaTrackingValues {
  readonly userId?: number;
  readonly oldValue?: number;
  readonly newValue?: number;
  readonly gain?: number;
}

/**
 * The normalization of `gamification.karma.tracking.create`
 * (gamification_karma_tracking.py:51-68): a missing old value is filled from
 * the user's current karma, and a gain with an old value becomes the new
 * value (the gain key is removed). `karmaByUserId` is the users' karma at
 * that moment; Odoo raises a KeyError for an unknown user, here the map
 * lookup defaults to 0.
 */
export function normalizeTrackingValues(
  values: KarmaTrackingValues,
  karmaByUserId: ReadonlyMap<number, number>,
): KarmaTrackingValues {
  const result: { userId?: number; oldValue?: number; newValue?: number; gain?: number } = {
    ...values,
  };
  if (!('oldValue' in result) && result.userId) {
    result.oldValue = karmaByUserId.get(result.userId) ?? 0;
  }
  if ('gain' in result && 'oldValue' in result) {
    result.newValue = (result.oldValue ?? 0) + (result.gain ?? 0);
    delete result.gain;
  }
  return result;
}

/** `normalizeTrackingValues` over a create list, in order. */
export function normalizeTrackingValuesList(
  valuesList: readonly KarmaTrackingValues[],
  karmaByUserId: ReadonlyMap<number, number>,
): KarmaTrackingValues[] {
  return valuesList.map((values) => normalizeTrackingValues(values, karmaByUserId));
}

export interface KarmaOrigin {
  readonly id: number;
  readonly model: string;
  /** `display_name`. */
  readonly displayName: string;
}

export interface KarmaUser {
  readonly id: number;
  readonly karma: number;
}

export interface AddKarmaValues {
  readonly gain: number;
  readonly source?: KarmaOrigin;
  readonly reason?: string;
  readonly oldValue?: number;
}

export interface KarmaTrackingEntry {
  readonly userId: number;
  readonly oldValue: number;
  readonly newValue: number;
  readonly originRef: string;
  readonly reason: string;
}

/**
 * _add_karma_batch (res_users.py:104-125): the tracking rows created for each
 * user. The origin is the explicit source or the acting user, the reason is
 * the explicit reason or 'Add Manually', and both are joined as
 * `reason (display_name #id)`. A supplied old value wins over the user karma.
 */
export function planKarmaTracking(
  entries: readonly { readonly user: KarmaUser; readonly values: AddKarmaValues }[],
  currentUser: KarmaOrigin,
  defaultReason = 'Add Manually',
): KarmaTrackingEntry[] {
  return entries.map(({ user, values }) => {
    const origin = values.source ?? currentUser;
    const reason = values.reason || defaultReason;
    const oldValue = values.oldValue === undefined ? user.karma : values.oldValue;
    return {
      userId: user.id,
      oldValue,
      newValue: oldValue + values.gain,
      originRef: `${origin.model},${origin.id}`,
      reason: `${reason} (${origin.displayName} #${origin.id})`,
    };
  });
}

/** The users.create karma hook (res_users.py:71-85). */
export function karmaTrackingFromUserCreate(
  user: KarmaUser,
  karma: number | false,
  currentUser: KarmaOrigin,
): KarmaTrackingEntry[] {
  if (!karma) {
    return [];
  }
  return planKarmaTracking(
    [{ user, values: { gain: Math.trunc(karma), oldValue: 0, reason: 'User Creation' } }],
    currentUser,
  );
}

/** The users.write karma hook (res_users.py:87-97). */
export function karmaTrackingFromUserWrite(
  user: KarmaUser,
  karma: number,
  currentUser: KarmaOrigin,
): KarmaTrackingEntry[] {
  const newKarma = Math.trunc(karma);
  if (newKarma === user.karma) {
    return [];
  }
  return planKarmaTracking([{ user, values: { gain: newKarma - user.karma } }], currentUser);
}

/** _add_karma (res_users.py:99-102). */
export function karmaTrackingFromAddKarma(
  user: KarmaUser,
  gain: number,
  currentUser: KarmaOrigin,
  source?: KarmaOrigin,
  reason?: string,
): KarmaTrackingEntry[] {
  return planKarmaTracking([{ user, values: { gain, source, reason } }], currentUser);
}

export interface KarmaTrackingRecord {
  readonly id: number;
  readonly userId: number;
  readonly oldValue: number;
  readonly newValue: number;
  /** `tracking_date`, an Odoo UTC datetime string. */
  readonly trackingDate: string;
}

/**
 * _compute_karma (res_users.py:21-46): each user's karma is the new value of
 * the latest tracking (`DISTINCT ON (user_id) ... ORDER BY tracking_date DESC,
 * id DESC`), or 0 without trackings. The rank recompute and its mail are out
 * of scope.
 */
export function computeKarma(
  userIds: readonly number[],
  trackings: readonly KarmaTrackingRecord[],
): Map<number, number> {
  const latest = new Map<number, KarmaTrackingRecord>();
  const wanted = new Set(userIds);
  for (const tracking of trackings) {
    if (!wanted.has(tracking.userId)) continue;
    const previous = latest.get(tracking.userId);
    if (
      !previous ||
      tracking.trackingDate > previous.trackingDate ||
      (tracking.trackingDate === previous.trackingDate && tracking.id > previous.id)
    ) {
      latest.set(tracking.userId, tracking);
    }
  }
  return new Map(userIds.map((id) => [id, latest.get(id)?.newValue ?? 0]));
}

export interface KarmaGainRange {
  readonly fromDate?: DateString | false;
  readonly toDate?: DateString | false;
}

/**
 * _get_user_ids_ranked_by_karma (res_users.py:127-157): users ordered by the
 * sum of their tracking gains in the period, descending, then by user id
 * descending; users without trackings count 0. `from_date` and `to_date` are
 * inclusive days. The SQL pagination is `limit`/`offset`.
 */
export function rankUserIdsByKarmaGain(
  userIds: readonly number[],
  trackings: readonly KarmaTrackingRecord[],
  range: KarmaGainRange = {},
  limit = 30,
  offset = 0,
): number[] {
  const totals = new Map<number, number>(userIds.map((id) => [id, 0]));
  for (const tracking of trackings) {
    if (!totals.has(tracking.userId)) continue;
    const day = datePart(tracking.trackingDate);
    if (range.fromDate && day < range.fromDate) continue;
    if (range.toDate && day > range.toDate) continue;
    totals.set(
      tracking.userId,
      (totals.get(tracking.userId) ?? 0) + tracking.newValue - tracking.oldValue,
    );
  }
  return [...totals.entries()]
    .sort(([leftId, left], [rightId, right]) => right - left || rightId - leftId)
    .map(([id]) => id)
    .slice(offset, offset + limit);
}

export interface KarmaGainPosition {
  readonly userId: number;
  readonly karmaGainTotal: number;
  readonly karmaPosition: number;
}

/**
 * _get_tracking_karma_gain_position (res_users.py:159-216): the absolute
 * position of each selected user in the karma-gain ranking of the domain
 * users. Ties keep the domain order here; the SQL `row_number()` has no
 * tie-breaker, so the tie order is unspecified in Odoo. The SQL joins
 * trackings only for active users, so every domain user is assumed active.
 */
export function computeKarmaGainPositions(
  domainUserIds: readonly number[],
  trackings: readonly KarmaTrackingRecord[],
  selectedUserIds: readonly number[],
  range: KarmaGainRange = {},
): KarmaGainPosition[] {
  if (selectedUserIds.length === 0) {
    return [];
  }
  const totals = new Map<number, number>(domainUserIds.map((id) => [id, 0]));
  for (const tracking of trackings) {
    if (!totals.has(tracking.userId)) continue;
    const day = datePart(tracking.trackingDate);
    if (range.fromDate && day < range.fromDate) continue;
    if (range.toDate && day > range.toDate) continue;
    totals.set(
      tracking.userId,
      (totals.get(tracking.userId) ?? 0) + tracking.newValue - tracking.oldValue,
    );
  }
  const ranking = [...totals.entries()].sort(([, left], [, right]) => right - left);
  const positions = new Map<number, KarmaGainPosition>();
  ranking.forEach(([userId, karmaGainTotal], index) => {
    positions.set(userId, { userId, karmaGainTotal, karmaPosition: index + 1 });
  });
  return selectedUserIds
    .map((id) => positions.get(id))
    .filter((position): position is KarmaGainPosition => position !== undefined)
    .sort((left, right) => left.karmaPosition - right.karmaPosition);
}

/**
 * _consolidate_cron (gamification_karma_tracking.py:71-74) with the default
 * end date of _process_consolidate (:76-79): the month two months before
 * today, as date strings.
 */
export function consolidationWindow(today: DateString): {
  fromDate: DateString;
  toDate: DateString;
} {
  const fromDate = addMonths(firstDayOfMonth(today), -2);
  return { fromDate, toDate: lastDayOfMonth(fromDate) };
}

/** The consolidation tracking reason (_process_consolidate, :76-79). */
export function consolidationReason(fromDate: DateString, toDate: DateString): string {
  return `Consolidation from ${fromDate} to ${toDate}`;
}

/** _compute_origin_ref_model_name (gamification_karma_tracking.py:42-48). */
export function originRefModelName(originRef: string | false): string | false {
  if (!originRef) {
    return false;
  }
  return originRef.split(',')[0] ?? false;
}
