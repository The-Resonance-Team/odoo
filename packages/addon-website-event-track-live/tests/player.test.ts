import { describe, expect, test } from 'bun:test';

import { YT_PLAYER_STATE, youtubePlayerStateEvent } from '../index';

// Odoo source: odoo-old/addons/website_event_track_live/static/src/interactions/
// website_event_track_live.js:34-49 (pinned 67611077d3ee). No Odoo test covers
// it; the cases are derived from the source.

describe('youtubePlayerStateEvent (onPlayerStateChange, :34-49)', () => {
  test('ended, playing and paused map to the dispatched events', () => {
    expect(youtubePlayerStateEvent(YT_PLAYER_STATE.ENDED)).toBe('video-ended');
    expect(youtubePlayerStateEvent(YT_PLAYER_STATE.PLAYING)).toBe('video-playing');
    expect(youtubePlayerStateEvent(YT_PLAYER_STATE.PAUSED)).toBe('video-paused');
  });

  test('the YT.PlayerState values are 0, 1 and 2', () => {
    expect(YT_PLAYER_STATE).toEqual({ ENDED: 0, PLAYING: 1, PAUSED: 2 });
  });

  test('unstarted, buffering, cued and unknown states do nothing', () => {
    expect(youtubePlayerStateEvent(-1)).toBeNull();
    expect(youtubePlayerStateEvent(3)).toBeNull();
    expect(youtubePlayerStateEvent(5)).toBeNull();
    expect(youtubePlayerStateEvent(42)).toBeNull();
  });
});
