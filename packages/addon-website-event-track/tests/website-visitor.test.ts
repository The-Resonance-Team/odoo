import { describe, expect, test } from 'bun:test';
import {
  computeEventTrackWishlistedIds,
  inactiveVisitorsDomain,
  planVisitorMerge,
  searchEventTrackWishlistedIds,
  UnsupportedVisitorWishlistSearchError,
} from '../index';

describe('website visitor wishlist', () => {
  test('distinct wishlisted tracks per visitor', () => {
    expect(
      computeEventTrackWishlistedIds({
        visitorIds: [1, 2],
        trackVisitors: [
          { visitorId: 1, trackId: 10, isWishlisted: true },
          { visitorId: 1, trackId: 11, isWishlisted: true },
          { visitorId: 1, trackId: 10, isWishlisted: true },
          { visitorId: 1, trackId: 12, isWishlisted: false },
        ],
      }),
    ).toEqual({
      1: { trackIds: [10, 11], count: 2 },
      2: { trackIds: [], count: 0 },
    });
  });

  test('the search rejects not-in operators and plans the subquery', () => {
    expect(() => searchEventTrackWishlistedIds('not in', [1])).toThrow(
      UnsupportedVisitorWishlistSearchError,
    );
    expect(() => searchEventTrackWishlistedIds('not any', [1])).toThrow(
      "Unsupported 'Not In' operation on track wishlist visitors",
    );
    expect(searchEventTrackWishlistedIds('in', [1, 2])).toEqual({
      trackVisitorDomain: [
        ['track_id', 'in', [1, 2]],
        ['is_wishlisted', '=', true],
      ],
      visitorField: 'visitor_id',
      resultField: 'id',
    });
  });

  test('inactive visitors exclude anyone with a track visitor row', () => {
    expect(inactiveVisitorsDomain([['active', '=', true]])).toEqual([
      '&',
      ['active', '=', true],
      ['event_track_visitor_ids', '=', false],
    ]);
    expect(inactiveVisitorsDomain([])).toEqual([['event_track_visitor_ids', '=', false]]);
  });

  test('merge moves the rows and gives the partnerless ones the target partner', () => {
    expect(
      planVisitorMerge({
        sourceTrackVisitors: [
          { id: 1, partnerId: 5 },
          { id: 2, partnerId: null },
        ],
        targetVisitorId: 9,
        targetPartnerId: 7,
      }),
    ).toEqual({
      reassignVisitorTo: 9,
      setPartner: [{ trackVisitorId: 2, partnerId: 7 }],
    });
  });
});
