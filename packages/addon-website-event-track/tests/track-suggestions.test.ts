import { describe, expect, test } from 'bun:test';
import { rankTrackSuggestions, trackSuggestionDomain, type SuggestionTrack } from '../index';

// Mirrors odoo-old/addons/website_event_track/tests/test_track_internals.py
// TestTrackSuggestions.test_track_suggestion, with the random tie-break fixed.
const current = { id: 1, tagIds: [1, 2], locationId: 1 };

function track(overrides: Partial<SuggestionTrack> & { id: number }): SuggestionTrack {
  return {
    isPublished: true,
    trackStartRemaining: 0,
    trackStartRelative: 120,
    isTrackDone: false,
    isReminderOn: false,
    wishlistedByDefault: false,
    tagIds: [],
    locationId: null,
    ...overrides,
  };
}

const baseTracks = [
  track({ id: 2, locationId: 2 }),
  track({ id: 3, locationId: 2, tagIds: [1, 3, 4], isReminderOn: true }),
  track({ id: 4, tagIds: [1, 2] }),
  track({ id: 5, tagIds: [1, 3], wishlistedByDefault: true, isReminderOn: true }),
  track({ id: 6, locationId: 1, tagIds: [1, 3] }),
];

const rank = (tracks: SuggestionTrack[], limit: number | null = null) =>
  rankTrackSuggestions({ tracks, current, limit, randomInt: () => 0 }).map((entry) => entry.id);

describe('track suggestions', () => {
  test('orders by reminder, default wishlist, tags, location then random', () => {
    expect(rank(baseTracks)).toEqual([3, 5, 4, 6, 2]);
    expect(rank(baseTracks, 1)).toEqual([3]);
  });

  test('without the manual wishlist the default one is first', () => {
    const tracks = baseTracks.map((entry) =>
      entry.id === 3 ? { ...entry, isReminderOn: false } : entry,
    );
    expect(rank(tracks, 1)).toEqual([5]);
  });

  test('a blacklisted default track falls back to tags', () => {
    const tracks = baseTracks.map((entry) =>
      entry.id === 3 || entry.id === 5 ? { ...entry, isReminderOn: false } : entry,
    );
    expect(rank(tracks, 1)).toEqual([4]);
  });

  test('without tags the matching location wins', () => {
    const tracks = baseTracks.map((entry) => ({
      ...entry,
      tagIds: [],
      isReminderOn: false,
      wishlistedByDefault: false,
    }));
    expect(rank(tracks, 1)).toEqual([6]);
  });

  test('without tags or locations the order is the stable candidate order', () => {
    const tracks = baseTracks.map((entry) => ({
      ...entry,
      tagIds: [],
      locationId: null,
      isReminderOn: false,
      wishlistedByDefault: false,
    }));
    expect(rank(tracks, 1)[0]).toBe(2);
  });

  test('candidate domain excludes the current track and can be restricted', () => {
    expect(trackSuggestionDomain({ eventId: 5, trackId: 1 })).toEqual([
      '&',
      ['event_id', '=', 5],
      ['id', '!=', 1],
    ]);
    expect(
      trackSuggestionDomain({
        eventId: 5,
        trackId: 1,
        restrictDomain: [['is_published', '=', true]],
      }),
    ).toEqual(['&', '&', ['event_id', '=', 5], ['id', '!=', 1], ['is_published', '=', true]]);
  });
});
