// Pure ports of event.track wishlist and reminder behavior.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee):
//   _compute_is_reminder_on      :326-364
//   _compute_wishlist_visitor_ids :366-381
//   _search_wishlist_visitor_ids :383-393
// plus controllers/event_track.py:399-426 (track_reminder_toggle) and
// :428-459 (send_email_reminder). Searches and writes are the caller's.

export class UnsupportedWishlistSearchError extends Error {
  constructor() {
    super("Unsupported 'Not In' operation on track wishlist visitors");
    this.name = 'UnsupportedWishlistSearchError';
  }
}

export interface TrackVisitorRow {
  readonly trackId: number;
  readonly partnerId?: number | null;
  readonly visitorId?: number | null;
  readonly isWishlisted: boolean;
  readonly isBlacklisted?: boolean;
}

export interface ReminderTrack {
  readonly id: number;
  readonly wishlistedByDefault: boolean;
}

export interface IsReminderOnInput {
  readonly userIsPublic: boolean;
  readonly currentVisitorId: number | null;
  readonly tracks: readonly ReminderTrack[];
  /** The event.track.visitor rows the visitor/partner domain selects. */
  readonly trackVisitors: readonly TrackVisitorRow[];
}

/**
 * `_compute_is_reminder_on` (:326-364): for a public user without visitor the
 * default wishlist flag is the answer; otherwise the matching track visitor
 * row decides, where a manual wishlist wins and a blacklist removes a default
 * one. The last row of a track wins, as in Odoo's dict comprehension.
 */
export function computeIsReminderOn(input: IsReminderOnInput): Record<number, boolean> {
  const { userIsPublic, currentVisitorId, tracks, trackVisitors } = input;
  const result: Record<number, boolean> = {};
  if (userIsPublic && currentVisitorId === null) {
    for (const track of tracks) result[track.id] = track.wishlistedByDefault;
    return result;
  }
  const byTrack = new Map<number, TrackVisitorRow>();
  for (const row of trackVisitors) byTrack.set(row.trackId, row);
  for (const track of tracks) {
    const row = byTrack.get(track.id);
    if (row) {
      result[track.id] = row.isWishlisted || (track.wishlistedByDefault && !row.isBlacklisted);
    } else {
      result[track.id] = track.wishlistedByDefault;
    }
  }
  return result;
}

export interface WishlistVisitorValues {
  readonly visitorIds: readonly number[];
  readonly count: number;
}

/**
 * `_compute_wishlist_visitor_ids` (:366-381): group the wishlisted track
 * visitor rows per track; the ids are the distinct visitors while the count
 * is the number of rows (there can be more rows than visitors).
 */
export function computeWishlistVisitorIds(input: {
  readonly trackIds: readonly number[];
  readonly trackVisitors: readonly TrackVisitorRow[];
}): Record<number, WishlistVisitorValues> {
  const result: Record<number, WishlistVisitorValues> = {};
  for (const trackId of input.trackIds) result[trackId] = { visitorIds: [], count: 0 };
  for (const row of input.trackVisitors) {
    if (!row.isWishlisted || !(row.trackId in result)) continue;
    const current = result[row.trackId];
    const visitorIds =
      row.visitorId !== null &&
      row.visitorId !== undefined &&
      !current.visitorIds.includes(row.visitorId)
        ? [...current.visitorIds, row.visitorId]
        : current.visitorIds;
    result[row.trackId] = { visitorIds, count: current.count + 1 };
  }
  return result;
}

export interface WishlistSearchPlan {
  /** Domain on event.track.visitor. */
  readonly trackVisitorDomain: readonly (readonly [string, string, unknown])[];
  /** Field of that subquery the outer domain selects. */
  readonly trackField: 'track_id';
  /** Field of event.track the outer domain filters. */
  readonly resultField: 'id';
}

/**
 * `_search_wishlist_visitor_ids` (:383-393): 'not in' and 'not any' raise a
 * UserError; otherwise the domain is `id in` the track ids of the wishlisted
 * track visitors matching the operator. The subselect is the caller's.
 */
export function searchWishlistVisitorIds(operator: string, operand: unknown): WishlistSearchPlan {
  if (operator === 'not in' || operator === 'not any') {
    throw new UnsupportedWishlistSearchError();
  }
  return {
    trackVisitorDomain: [
      ['visitor_id', operator, operand],
      ['is_wishlisted', '=', true],
    ],
    trackField: 'track_id',
    resultField: 'id',
  };
}

export interface ReminderToggleInput {
  readonly wishlistedByDefault: boolean;
  readonly setReminderOn: boolean;
  readonly trackVisitor: { readonly isWishlisted: boolean; readonly isBlacklisted: boolean } | null;
}

export interface ReminderTogglePlan {
  readonly error?: 'ignored';
  readonly updates?: { readonly isWishlisted?: boolean; readonly isBlacklisted?: boolean };
  readonly reminderOn?: boolean;
}

/**
 * `track_reminder_toggle` (controllers/event_track.py:399-426): a normal
 * track stores the wishlist flag, a key track stores the opposite blacklist
 * flag, and a no-op change is ignored. The returned updates are the writes.
 */
export function planTrackReminderToggle(input: ReminderToggleInput): ReminderTogglePlan {
  const { wishlistedByDefault, setReminderOn, trackVisitor } = input;
  if (!wishlistedByDefault) {
    if (!trackVisitor || trackVisitor.isWishlisted === setReminderOn) return { error: 'ignored' };
    return { updates: { isWishlisted: setReminderOn }, reminderOn: setReminderOn };
  }
  if (!trackVisitor || trackVisitor.isBlacklisted !== setReminderOn) return { error: 'ignored' };
  return { updates: { isBlacklisted: !setReminderOn }, reminderOn: setReminderOn };
}

export type ReminderEmailError =
  | 'Invalid data.'
  | 'Invalid email.'
  | 'The talk is already finished.'
  | 'The talk has already begun.';

export interface ReminderEmailValidationInput {
  readonly trackExists: boolean;
  readonly validEmailTo: boolean;
  readonly trackIsDone: boolean;
  readonly eventIsFinished: boolean;
  readonly trackIsUpcoming: boolean;
}

/**
 * `send_email_reminder` (controllers/event_track.py:428-459): the first
 * failing check wins and is returned as Odoo's English message.
 */
export function validateReminderEmail(
  input: ReminderEmailValidationInput,
): ReminderEmailError | null {
  if (!input.trackExists) return 'Invalid data.';
  if (!input.validEmailTo) return 'Invalid email.';
  if (input.trackIsDone || input.eventIsFinished) return 'The talk is already finished.';
  if (!input.trackIsUpcoming) return 'The talk has already begun.';
  return null;
}
