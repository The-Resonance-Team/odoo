// Pure port of event.track suggestion ranking.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee): _get_track_suggestions :662-711.
// The search, the wishlist compute values and the random source are the
// caller's; `rankTrackSuggestions` takes the candidates in Odoo's
// `order='date asc'` order and keeps ties stable like Python's sorted.
import type { Domain } from './domain';
import { andDomains } from './domain';

/**
 * The candidate domain of `_get_track_suggestions` (:680-691): other tracks of
 * the same event, optionally restricted (the track page passes the published
 * domain). The search and its `order='date asc'` are the caller's.
 */
export function trackSuggestionDomain(input: {
  readonly eventId: number;
  readonly trackId: number;
  readonly restrictDomain?: Domain | null;
}): Domain {
  const base: Domain = ['&', ['event_id', '=', input.eventId], ['id', '!=', input.trackId]];
  if (input.restrictDomain) return andDomains(base, input.restrictDomain);
  return base;
}

export interface SuggestionTrack {
  readonly id: number;
  readonly isPublished: boolean;
  readonly trackStartRemaining: number;
  readonly trackStartRelative: number;
  readonly isTrackDone: boolean;
  readonly isReminderOn: boolean;
  readonly wishlistedByDefault: boolean;
  readonly tagIds: readonly number[];
  readonly locationId: number | null;
}

export interface SuggestionCurrent {
  readonly id: number;
  readonly tagIds: readonly number[];
  readonly locationId: number | null;
}

export type RandomInt = (min: number, max: number) => number;

/** Odoo's `randint(0, 20)`, both ends inclusive. */
export function defaultRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * The sort key of `_get_track_suggestions` (:695-709), in Odoo's order:
 * published, just-started and not done, future start, nearest start first,
 * reminder on, not a default wishlist, common tags, same location, random.
 * Booleans are 1/0 and the key is compared descending.
 */
export function trackSuggestionSortKey(
  track: SuggestionTrack,
  current: SuggestionCurrent,
  random: number,
): readonly number[] {
  const commonTagCount = track.tagIds.filter((tagId) => current.tagIds.includes(tagId)).length;
  return [
    track.isPublished ? 1 : 0,
    track.trackStartRemaining === 0 && track.trackStartRelative < 10 * 60 && !track.isTrackDone
      ? 1
      : 0,
    track.trackStartRemaining > 0 ? 1 : 0,
    -track.trackStartRemaining,
    track.isReminderOn ? 1 : 0,
    track.wishlistedByDefault ? 0 : 1,
    commonTagCount,
    track.locationId === current.locationId ? 1 : 0,
    random,
  ];
}

/** Descending lexicographic comparison of two sort keys. */
export function compareTrackSuggestions(a: readonly number[], b: readonly number[]): number {
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return -difference;
  }
  return 0;
}

/**
 * The ranking half of `_get_track_suggestions` (:695-711): sort the
 * candidates with the key above and cut to `limit` (null keeps all).
 */
export function rankTrackSuggestions(input: {
  readonly tracks: readonly SuggestionTrack[];
  readonly current: SuggestionCurrent;
  readonly limit?: number | null;
  readonly randomInt?: RandomInt;
}): SuggestionTrack[] {
  const randomInt = input.randomInt ?? defaultRandomInt;
  const keyed = input.tracks.map((track) => ({
    track,
    key: trackSuggestionSortKey(track, input.current, randomInt(0, 20)),
  }));
  keyed.sort((a, b) => compareTrackSuggestions(a.key, b.key));
  const ranked = keyed.map((entry) => entry.track);
  return input.limit === null || input.limit === undefined ? ranked : ranked.slice(0, input.limit);
}
