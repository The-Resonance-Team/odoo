// Pure ports of the YouTube player state handling of
// website_event_track_live.
// Source: odoo-old/addons/website_event_track_live/static/src/interactions/
//   website_event_track_live.js (pinned 67611077d3ee)
//   onPlayerStateChange :34-49
// The YT player, the DOM and the interaction lifecycle stay with the caller.

/** The YT.PlayerState values the interaction reacts to (`:39-47`). */
export const YT_PLAYER_STATE = {
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
} as const;

export type TrackLiveVideoEvent = 'video-ended' | 'video-playing' | 'video-paused';

/**
 * `onPlayerStateChange` (`website_event_track_live.js:34-49`): ended,
 * playing and paused dispatch an event; every other state does nothing.
 */
export function youtubePlayerStateEvent(state: number): TrackLiveVideoEvent | null {
  switch (state) {
    case YT_PLAYER_STATE.ENDED:
      return 'video-ended';
    case YT_PLAYER_STATE.PLAYING:
      return 'video-playing';
    case YT_PLAYER_STATE.PAUSED:
      return 'video-paused';
    default:
      return null;
  }
}
