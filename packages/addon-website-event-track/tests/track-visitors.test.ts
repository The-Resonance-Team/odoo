import { describe, expect, test } from 'bun:test';
import { computeTrackVisitorPartnerId, planEventTrackVisitors, trackVisitorDomain } from '../index';

describe('track visitor domain', () => {
  test('public user matches by visitor', () => {
    expect(trackVisitorDomain({ userIsPublic: true, currentVisitorId: 7, partnerId: 3 })).toEqual([
      ['visitor_id', '=', 7],
    ]);
  });

  test('visitor and user match by partner OR visitor', () => {
    expect(trackVisitorDomain({ userIsPublic: false, currentVisitorId: 7, partnerId: 3 })).toEqual([
      '|',
      ['partner_id', '=', 3],
      ['visitor_id', '=', 7],
    ]);
  });

  test('without visitor only the partner is used', () => {
    expect(
      trackVisitorDomain({ userIsPublic: false, currentVisitorId: null, partnerId: 3 }),
    ).toEqual([['partner_id', '=', 3]]);
  });
});

describe('event track visitors plan', () => {
  const rows = [
    { trackId: 1, partnerId: 3, visitorId: null },
    { trackId: 2, partnerId: null, visitorId: 7 },
    { trackId: 4, partnerId: 3, visitorId: null },
  ];

  test('matches existing rows and lists missing tracks', () => {
    const plan = planEventTrackVisitors({
      trackIds: [1, 2, 3],
      trackVisitors: rows,
      userIsPublic: false,
      currentVisitorId: 7,
      partnerId: 3,
      forceCreate: false,
    });
    expect(plan.matched.map((row) => row.trackId)).toEqual([1, 2]);
    expect(plan.missingTrackIds).toEqual([3]);
    expect(plan.toCreate).toEqual([]);
  });

  test('forced creation uses the visitor and the partner for a user', () => {
    const plan = planEventTrackVisitors({
      trackIds: [1, 2, 3],
      trackVisitors: rows,
      userIsPublic: false,
      currentVisitorId: 7,
      partnerId: 3,
      forceCreate: true,
    });
    expect(plan.toCreate).toEqual([{ trackId: 3, visitorId: 7, partnerId: 3 }]);
  });

  test('a public user only matches its visitor and creates without partner', () => {
    const plan = planEventTrackVisitors({
      trackIds: [1, 2, 3],
      trackVisitors: rows,
      userIsPublic: true,
      currentVisitorId: 7,
      partnerId: 3,
      forceCreate: true,
    });
    expect(plan.matched.map((row) => row.trackId)).toEqual([2]);
    expect(plan.toCreate).toEqual([
      { trackId: 1, visitorId: 7, partnerId: null },
      { trackId: 3, visitorId: 7, partnerId: null },
    ]);
  });
});

describe('track visitor partner compute', () => {
  test('keeps a partner, else takes the visitor partner', () => {
    expect(computeTrackVisitorPartnerId({ partnerId: 4, visitorPartnerId: 5 })).toBe(4);
    expect(computeTrackVisitorPartnerId({ partnerId: null, visitorPartnerId: 5 })).toBe(5);
    expect(computeTrackVisitorPartnerId({ partnerId: null, visitorPartnerId: null })).toBeNull();
  });
});
