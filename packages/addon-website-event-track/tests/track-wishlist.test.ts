import { describe, expect, test } from 'bun:test';
import {
  computeIsReminderOn,
  computeWishlistVisitorIds,
  planTrackReminderToggle,
  searchWishlistVisitorIds,
  UnsupportedWishlistSearchError,
  validateReminderEmail,
} from '../index';

describe('is reminder on', () => {
  const tracks = [
    { id: 1, wishlistedByDefault: false },
    { id: 2, wishlistedByDefault: true },
    { id: 3, wishlistedByDefault: true },
    { id: 4, wishlistedByDefault: true },
  ];

  test('public user without visitor keeps the defaults', () => {
    expect(
      computeIsReminderOn({
        userIsPublic: true,
        currentVisitorId: null,
        tracks,
        trackVisitors: [],
      }),
    ).toEqual({ 1: false, 2: true, 3: true, 4: true });
  });

  test('a wishlist row wins, blacklist removes a default, absent rows default', () => {
    const result = computeIsReminderOn({
      userIsPublic: true,
      currentVisitorId: 7,
      tracks,
      trackVisitors: [
        { trackId: 1, isWishlisted: true },
        { trackId: 3, isWishlisted: false, isBlacklisted: true },
        { trackId: 4, isWishlisted: false, isBlacklisted: false },
      ],
    });
    expect(result).toEqual({ 1: true, 2: true, 3: false, 4: true });
  });

  test('the last row of a track wins', () => {
    const result = computeIsReminderOn({
      userIsPublic: true,
      currentVisitorId: 7,
      tracks: [{ id: 2, wishlistedByDefault: true }],
      trackVisitors: [
        { trackId: 2, isWishlisted: false, isBlacklisted: false },
        { trackId: 2, isWishlisted: false, isBlacklisted: true },
      ],
    });
    expect(result).toEqual({ 2: false });
  });
});

describe('wishlist visitors', () => {
  test('groups wishlisted rows per track: distinct visitors, row count', () => {
    const result = computeWishlistVisitorIds({
      trackIds: [1, 2],
      trackVisitors: [
        { trackId: 1, visitorId: 10, isWishlisted: true },
        { trackId: 1, visitorId: 11, isWishlisted: true },
        { trackId: 1, visitorId: 10, isWishlisted: true },
        { trackId: 1, visitorId: 12, isWishlisted: false },
      ],
    });
    expect(result).toEqual({
      1: { visitorIds: [10, 11], count: 3 },
      2: { visitorIds: [], count: 0 },
    });
  });

  test('unsupported operators raise, supported ones build the subquery plan', () => {
    expect(() => searchWishlistVisitorIds('not in', [1])).toThrow(UnsupportedWishlistSearchError);
    expect(() => searchWishlistVisitorIds('not any', [1])).toThrow(
      "Unsupported 'Not In' operation on track wishlist visitors",
    );
    expect(searchWishlistVisitorIds('in', [1, 2])).toEqual({
      trackVisitorDomain: [
        ['visitor_id', 'in', [1, 2]],
        ['is_wishlisted', '=', true],
      ],
      trackField: 'track_id',
      resultField: 'id',
    });
  });
});

describe('reminder toggle plan', () => {
  test('normal track stores the wishlist flag and ignores a no-op', () => {
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: false,
        setReminderOn: true,
        trackVisitor: null,
      }),
    ).toEqual({
      error: 'ignored',
    });
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: false,
        setReminderOn: true,
        trackVisitor: { isWishlisted: false, isBlacklisted: false },
      }),
    ).toEqual({ updates: { isWishlisted: true }, reminderOn: true });
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: false,
        setReminderOn: true,
        trackVisitor: { isWishlisted: true, isBlacklisted: false },
      }),
    ).toEqual({ error: 'ignored' });
  });

  test('key track stores the opposite blacklist flag', () => {
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: true,
        setReminderOn: false,
        trackVisitor: { isWishlisted: true, isBlacklisted: false },
      }),
    ).toEqual({ updates: { isBlacklisted: true }, reminderOn: false });
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: true,
        setReminderOn: true,
        trackVisitor: { isWishlisted: true, isBlacklisted: true },
      }),
    ).toEqual({ updates: { isBlacklisted: false }, reminderOn: true });
    expect(
      planTrackReminderToggle({
        wishlistedByDefault: true,
        setReminderOn: true,
        trackVisitor: { isWishlisted: true, isBlacklisted: false },
      }),
    ).toEqual({ error: 'ignored' });
  });
});

describe('reminder email validation', () => {
  const valid = {
    trackExists: true,
    validEmailTo: true,
    trackIsDone: false,
    eventIsFinished: false,
    trackIsUpcoming: true,
  };

  test('the first failing check wins', () => {
    expect(validateReminderEmail(valid)).toBeNull();
    expect(validateReminderEmail({ ...valid, trackExists: false })).toBe('Invalid data.');
    expect(validateReminderEmail({ ...valid, validEmailTo: false })).toBe('Invalid email.');
    expect(validateReminderEmail({ ...valid, trackIsDone: true })).toBe(
      'The talk is already finished.',
    );
    expect(validateReminderEmail({ ...valid, eventIsFinished: true })).toBe(
      'The talk is already finished.',
    );
    expect(validateReminderEmail({ ...valid, trackIsUpcoming: false })).toBe(
      'The talk has already begun.',
    );
  });
});
