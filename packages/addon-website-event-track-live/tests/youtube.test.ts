import { describe, expect, test } from 'bun:test';

import {
  extractYoutubeVideoId,
  isYoutubeChatAvailable,
  selectYoutubeThumbnailTracks,
  youtubeThumbnailUrl,
} from '../index';

// Odoo source: odoo-old/addons/website_event_track_live/models/event_track.py
// (pinned 67611077d3ee). The addon has no tests/ directory, so the cases are
// derived from the source; the demo URLs come from data/event_track_demo.xml.

describe('extractYoutubeVideoId (_compute_youtube_video_id, :19-29)', () => {
  test('extracts the 11-character id from the supported URL shapes', () => {
    // data/event_track_demo.xml uses watch?v= URLs.
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=qRrA8al77a0')).toBe(
      'qRrA8al77a0',
    );
    expect(extractYoutubeVideoId('https://youtu.be/bZ-queeu-lk')).toBe('bZ-queeu-lk');
    expect(extractYoutubeVideoId('https://www.youtube.com/embed/gV3g5FzmQiM')).toBe('gV3g5FzmQiM');
    expect(extractYoutubeVideoId('https://www.youtube.com/live/loP-Nd7M5s8')).toBe('loP-Nd7M5s8');
    expect(extractYoutubeVideoId('https://www.youtube.com/v/abcdefghijk')).toBe('abcdefghijk');
    expect(extractYoutubeVideoId('https://www.youtube.com/u/s/abcdefghijk')).toBe('abcdefghijk');
    expect(extractYoutubeVideoId('https://example.com/embed/abcdefghijk?x=1')).toBe('abcdefghijk');
  });

  test('anything that is not exactly 11 characters is empty (:25)', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghij')).toBeNull();
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghijkl')).toBeNull();
    expect(extractYoutubeVideoId('https://example.com/no-video')).toBeNull();
  });

  test('the id stops at #, & or ? (:23)', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghijk&t=42')).toBe(
      'abcdefghijk',
    );
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghijk#frag')).toBe(
      'abcdefghijk',
    );
    expect(extractYoutubeVideoId('https://youtu.be/abcdefghijk?t=42')).toBe('abcdefghijk');
  });

  test('the greedy prefix makes the last candidate win, so a bad last one clears the id (:23-29)', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghijk&v=zzzzzzzzzzz')).toBe(
      'zzzzzzzzzzz',
    );
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=abcdefghijk&v=bad')).toBeNull();
  });

  test('an empty URL is empty', () => {
    expect(extractYoutubeVideoId('')).toBeNull();
    expect(extractYoutubeVideoId(null)).toBeNull();
    expect(extractYoutubeVideoId(undefined)).toBeNull();
  });
});

describe('youtubeThumbnailUrl and selectYoutubeThumbnailTracks (_compute_website_image_url, :31-36)', () => {
  test('the thumbnail URL is the maxres YouTube image (:36)', () => {
    expect(youtubeThumbnailUrl('abcdefghijk')).toBe(
      'https://img.youtube.com/vi/abcdefghijk/maxresdefault.jpg',
    );
  });

  test('only tracks without a website image and with a video id are selected (:33)', () => {
    const tracks = [
      { name: 'no image, id', hasWebsiteImage: false, youtubeVideoId: 'abcdefghijk' },
      { name: 'image, id', hasWebsiteImage: true, youtubeVideoId: 'abcdefghijk' },
      { name: 'no image, no id', hasWebsiteImage: false, youtubeVideoId: null },
      { name: 'image, no id', hasWebsiteImage: true, youtubeVideoId: null },
    ];
    expect(selectYoutubeThumbnailTracks(tracks).map((track) => track.name)).toEqual([
      'no image, id',
    ]);
  });

  test('an empty selection leaves the base compute to run on every track', () => {
    expect(selectYoutubeThumbnailTracks([])).toEqual([]);
  });
});

describe('isYoutubeChatAvailable (_compute_is_youtube_chat_available, :38-41)', () => {
  const base = {
    youtubeVideoUrl: 'https://youtu.be/abcdefghijk',
    isYoutubeReplay: false,
    isTrackSoon: false,
    isTrackLive: false,
  };

  test('needs a video URL, no replay, and a soon or live track', () => {
    expect(isYoutubeChatAvailable({ ...base, isTrackSoon: true })).toBe(true);
    expect(isYoutubeChatAvailable({ ...base, isTrackLive: true })).toBe(true);
    expect(isYoutubeChatAvailable(base)).toBe(false);
    expect(isYoutubeChatAvailable({ ...base, isYoutubeReplay: true, isTrackLive: true })).toBe(
      false,
    );
    expect(isYoutubeChatAvailable({ ...base, youtubeVideoUrl: '', isTrackLive: true })).toBe(false);
    expect(isYoutubeChatAvailable({ ...base, youtubeVideoUrl: null, isTrackLive: true })).toBe(
      false,
    );
  });
});
