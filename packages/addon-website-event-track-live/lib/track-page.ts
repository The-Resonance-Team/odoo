// Pure ports of the website_event_track_live track page decisions.
// Source: odoo-old/addons/website_event_track_live/controllers/session.py
// (pinned 67611077d3ee)
//   _event_track_page_get_values :12-20
// The request, the super controller values and website_event_track's option
// parsing stay with the caller.

export interface TrackLiveFlags {
  readonly youtubeVideoUrl: string | null | undefined;
  readonly isYoutubeReplay: boolean;
  readonly isTrackSoon: boolean;
  readonly isTrackLive: boolean;
  readonly isTrackDone: boolean;
}

export interface TrackPageOptions {
  /** The query-string option; `undefined` means the caller passed none. */
  readonly widescreen?: string | boolean;
}

/**
 * `_event_track_page_get_values` (`session.py:12-15`): a missing widescreen
 * option defaults to a YouTube URL on a replay, soon, live or done track. An
 * explicit option (including '0') is kept as given; the later `bool()` and
 * `'0'` parsing belong to website_event_track.
 */
export function defaultWidescreenOption(
  options: TrackPageOptions,
  track: TrackLiveFlags,
): string | boolean {
  if (options.widescreen !== undefined) {
    return options.widescreen;
  }
  return (
    Boolean(track.youtubeVideoUrl) &&
    (track.isYoutubeReplay || track.isTrackSoon || track.isTrackLive || track.isTrackDone)
  );
}

/**
 * The user-agent regex (`session.py:19`): YouTube disables chat embeds on all
 * mobile devices and Odoo mirrors that naively, case-sensitively.
 */
const MOBILE_CHAT_DISABLED_PATTERN = /^.*(Android|iPad|iPhone).*/;

/**
 * `_event_track_page_get_values` (`session.py:16-20`): true when the resolved
 * User-Agent header mentions Android, iPad or iPhone. Resolving the header
 * (`User-Agent`, then `user-agent`, then '') is the caller's job.
 */
export function isMobileChatDisabled(userAgent: string | null | undefined): boolean {
  return MOBILE_CHAT_DISABLED_PATTERN.test(userAgent ?? '');
}
