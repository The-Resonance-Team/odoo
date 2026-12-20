// Pure ports of website_event_track extensions on website.visitor.
// Source: odoo-old/addons/website_event_track/models/website_visitor.py
// (pinned 67611077d3ee):
//   _compute_event_track_wishlisted_ids :24-34
//   _search_event_track_wishlisted_ids :36-47
//   _inactive_visitors_domain :49-52
//   _merge_visitor :54-60
// The ORM reads, writes and the merge itself are the caller's.
import type { Domain } from './domain';
import { andDomains } from './domain';

export class UnsupportedVisitorWishlistSearchError extends Error {
  constructor() {
    super("Unsupported 'Not In' operation on track wishlist visitors");
    this.name = 'UnsupportedVisitorWishlistSearchError';
  }
}

export interface WishlistedTrackVisitorRow {
  readonly visitorId: number;
  readonly trackId: number;
  readonly isWishlisted: boolean;
}

export interface WishlistedTrackValues {
  readonly trackIds: readonly number[];
  readonly count: number;
}

/**
 * `_compute_event_track_wishlisted_ids` (:24-34): the distinct wishlisted
 * tracks per visitor; the count is their number (Odoo's array_agg then len).
 */
export function computeEventTrackWishlistedIds(input: {
  readonly visitorIds: readonly number[];
  readonly trackVisitors: readonly WishlistedTrackVisitorRow[];
}): Record<number, WishlistedTrackValues> {
  const result: Record<number, WishlistedTrackValues> = {};
  for (const visitorId of input.visitorIds) result[visitorId] = { trackIds: [], count: 0 };
  for (const row of input.trackVisitors) {
    if (!row.isWishlisted || !(row.visitorId in result)) continue;
    const current = result[row.visitorId];
    const trackIds = current.trackIds.includes(row.trackId)
      ? current.trackIds
      : [...current.trackIds, row.trackId];
    result[row.visitorId] = { trackIds, count: trackIds.length };
  }
  return result;
}

export interface VisitorWishlistSearchPlan {
  /** Domain on event.track.visitor. */
  readonly trackVisitorDomain: readonly (readonly [string, string, unknown])[];
  /** Field of that subquery the outer domain selects. */
  readonly visitorField: 'visitor_id';
  /** Field of website.visitor the outer domain filters. */
  readonly resultField: 'id';
}

/**
 * `_search_event_track_wishlisted_ids` (:36-47): 'not in' and 'not any' raise
 * a UserError; otherwise `id in` the visitors of the matching wishlisted track
 * visitors. The subselect is the caller's.
 */
export function searchEventTrackWishlistedIds(
  operator: string,
  operand: unknown,
): VisitorWishlistSearchPlan {
  if (operator === 'not in' || operator === 'not any') {
    throw new UnsupportedVisitorWishlistSearchError();
  }
  return {
    trackVisitorDomain: [
      ['track_id', operator, operand],
      ['is_wishlisted', '=', true],
    ],
    visitorField: 'visitor_id',
    resultField: 'id',
  };
}

/**
 * `_inactive_visitors_domain` (:49-52): the super domain ANDed with "no track
 * visitor rows", so visitors with wishlisted tracks are never pruned.
 */
export function inactiveVisitorsDomain(base: Domain): Domain {
  return andDomains(base, [['event_track_visitor_ids', '=', false]]);
}

export interface VisitorMergePlan {
  readonly reassignVisitorTo: number;
  readonly setPartner: readonly {
    readonly trackVisitorId: number;
    readonly partnerId: number | null;
  }[];
}

/**
 * `_merge_visitor` (:54-60): all track visitor rows move to the target, and
 * the rows without a partner take the target's partner. The merge itself is
 * the caller's.
 */
export function planVisitorMerge(input: {
  readonly sourceTrackVisitors: readonly {
    readonly id: number;
    readonly partnerId: number | null;
  }[];
  readonly targetVisitorId: number;
  readonly targetPartnerId: number | null;
}): VisitorMergePlan {
  return {
    reassignVisitorTo: input.targetVisitorId,
    setPartner: input.sourceTrackVisitors
      .filter((row) => !row.partnerId)
      .map((row) => ({ trackVisitorId: row.id, partnerId: input.targetPartnerId })),
  };
}
