// Pure ports of event.track.visitor matching and defaults.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee):
//   _get_event_track_visitors  :606-636
// and models/event_track_visitor.py:26-32 (_compute_partner_id).
// The ORM search, recordset union and create are the caller's; the plan below
// is the decision they apply.
import type { Domain } from './domain';

/**
 * The visitor/partner domain shared by `_get_event_track_visitors` (:606-636)
 * and `_compute_is_reminder_on` (:330-364): a public user is matched by
 * visitor, a visitor plus a user by partner OR visitor, otherwise by partner.
 */
export function trackVisitorDomain(input: {
  readonly userIsPublic: boolean;
  readonly currentVisitorId: number | null;
  readonly partnerId: number | null;
}): Domain {
  const { userIsPublic, currentVisitorId, partnerId } = input;
  if (userIsPublic) return [['visitor_id', '=', currentVisitorId]];
  if (currentVisitorId !== null) {
    return ['|', ['partner_id', '=', partnerId], ['visitor_id', '=', currentVisitorId]];
  }
  return [['partner_id', '=', partnerId]];
}

export interface TrackVisitorEntry {
  readonly trackId: number;
  readonly partnerId: number | null;
  readonly visitorId: number | null;
}

export interface EventTrackVisitorsPlan {
  /** Existing rows selected by the domain for the requested tracks. */
  readonly matched: readonly TrackVisitorEntry[];
  /** Tracks without a matching row, in the order of `trackIds`. */
  readonly missingTrackIds: readonly number[];
  /** Rows Odoo creates for the missing tracks when `forceCreate`. */
  readonly toCreate: readonly TrackVisitorEntry[];
}

/**
 * `_get_event_track_visitors` (:606-636): select the rows matching the
 * domain for these tracks; when forced, create one row per missing track with
 * the current visitor and, for non-public users, the partner.
 */
export function planEventTrackVisitors(input: {
  readonly trackIds: readonly number[];
  readonly trackVisitors: readonly TrackVisitorEntry[];
  readonly userIsPublic: boolean;
  readonly currentVisitorId: number | null;
  readonly partnerId: number | null;
  readonly forceCreate: boolean;
}): EventTrackVisitorsPlan {
  const { trackIds, trackVisitors, userIsPublic, currentVisitorId, partnerId, forceCreate } = input;
  const wanted = new Set(trackIds);
  const matched = trackVisitors.filter(
    (row) =>
      wanted.has(row.trackId) &&
      (userIsPublic
        ? row.visitorId === currentVisitorId
        : currentVisitorId !== null
          ? row.partnerId === partnerId || row.visitorId === currentVisitorId
          : row.partnerId === partnerId),
  );
  const covered = new Set(matched.map((row) => row.trackId));
  const missingTrackIds = trackIds.filter((trackId) => !covered.has(trackId));
  const toCreate = forceCreate
    ? missingTrackIds.map((trackId) => ({
        trackId,
        visitorId: currentVisitorId,
        partnerId: userIsPublic ? null : partnerId,
      }))
    : [];
  return { matched, missingTrackIds, toCreate };
}

/**
 * `_compute_partner_id` (event_track_visitor.py:26-32): an empty partner
 * takes the visitor's partner, and stays false when both are empty.
 */
export function computeTrackVisitorPartnerId(input: {
  readonly partnerId: number | null;
  readonly visitorPartnerId: number | null;
}): number | null {
  if (!input.partnerId) return input.visitorPartnerId ?? null;
  return input.partnerId;
}
