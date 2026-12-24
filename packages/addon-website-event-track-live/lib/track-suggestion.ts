// Pure ports of the website_event_track_live next-track suggestion.
// Sources: odoo-old/addons/website_event_track_live (pinned 67611077d3ee)
//   controllers/track_live.py
//     get_next_track_suggestion         :11-23
//     _prepare_track_suggestion_values  :25-36
//   static/src/interactions/website_event_track_live.js
//     showSuggestion                    :114-135
//   static/src/interactions/website_event_track_suggestion.js
//     updateTimer                       :44-51
// The RPC, the recordsets, rendering and redirects stay with the caller.

/** A domain leaf: Odoo's `(field, operator, value)` triple. */
export type TrackSuggestionDomainLeaf = readonly ['youtube_video_url', '!=', false];

/**
 * The extra restriction of `get_next_track_suggestion` (`track_live.py:15-18`):
 * suggested tracks must have a YouTube URL. The caller ANDs it after
 * `_get_event_tracks_domain`.
 */
export const NEXT_TRACK_SUGGESTION_FILTER: TrackSuggestionDomainLeaf = [
  'youtube_video_url',
  '!=',
  false,
];

/** `limit=1` (`track_live.py:18`). */
export const NEXT_TRACK_SUGGESTION_LIMIT = 1;

export interface CurrentTrackValues {
  readonly name: string;
  readonly websiteImageUrl: string | null;
}

export interface SuggestedTrackValues {
  readonly id: number;
  readonly name: string;
  readonly speakerName: string | null;
  readonly websiteUrl: string;
}

export interface TrackSuggestionValues {
  readonly current_track: {
    readonly name: string;
    readonly website_image_url: string | null;
  };
  readonly suggestion: {
    readonly id: number;
    readonly name: string;
    readonly speaker_name: string | null;
    readonly website_url: string;
  };
}

/**
 * `_prepare_track_suggestion_values` (`track_live.py:25-36`): the JSON-RPC
 * payload keeps Odoo's snake_case keys, read by the QWeb template.
 */
export function prepareTrackSuggestionValues(
  track: CurrentTrackValues,
  suggestion: SuggestedTrackValues,
): TrackSuggestionValues {
  return {
    current_track: {
      name: track.name,
      website_image_url: track.websiteImageUrl,
    },
    suggestion: {
      id: suggestion.id,
      name: suggestion.name,
      speaker_name: suggestion.speakerName,
      website_url: suggestion.websiteUrl,
    },
  };
}

/**
 * `get_next_track_suggestion` (`track_live.py:19-23`): no suggestion returns
 * `False` over RPC, `null` here; the sudo recordsets are the caller's.
 */
export function planNextTrackSuggestion(
  track: CurrentTrackValues,
  suggestion: SuggestedTrackValues | null,
): TrackSuggestionValues | null {
  if (!suggestion) {
    return null;
  }
  return prepareTrackSuggestionValues(track, suggestion);
}

export interface TrackLiveDataset {
  readonly trackName: string;
  readonly trackWebsiteImageUrl: string;
}

export interface ReplaySuggestionValues {
  readonly current_track: {
    readonly name: string;
    /** Odoo's spelling (`website_event_track_live.js:128`); the template reads `website_image_url`. */
    readonly wesite_image_url: string;
  };
}

export type SuggestionCoverTemplate =
  | 'website_event_track_live.website_event_track_suggestion'
  | 'website_event_track_live.website_event_track_replay_suggestion';

export interface SuggestionCover {
  readonly template: SuggestionCoverTemplate;
  readonly data: TrackSuggestionValues | ReplaySuggestionValues;
}

export interface SuggestionCoverInput {
  /** `this.outro` is already rendered. */
  readonly hasOutro: boolean;
  readonly nextSuggestion: TrackSuggestionValues | null;
  readonly dataset: TrackLiveDataset;
}

const SUGGESTION_TEMPLATE = 'website_event_track_live.website_event_track_suggestion';
const REPLAY_SUGGESTION_TEMPLATE = 'website_event_track_live.website_event_track_replay_suggestion';

/**
 * `showSuggestion` (`website_event_track_live.js:114-135`): nothing once an
 * outro exists; otherwise the suggestion template with the RPC result, or the
 * replay template with the element dataset. The listener and rendering stay
 * with the caller.
 */
export function planSuggestionCover(input: SuggestionCoverInput): SuggestionCover | null {
  if (input.hasOutro) {
    return null;
  }
  if (input.nextSuggestion) {
    return { template: SUGGESTION_TEMPLATE, data: input.nextSuggestion };
  }
  return {
    template: REPLAY_SUGGESTION_TEMPLATE,
    data: {
      current_track: {
        name: input.dataset.trackName,
        wesite_image_url: input.dataset.trackWebsiteImageUrl,
      },
    },
  };
}

export interface SuggestionTimerNext {
  readonly timer: number;
  /** The text written to `.owevent_track_suggestion_timer_text`, null when redirecting. */
  readonly label: string | null;
  readonly redirect: boolean;
}

/**
 * `updateTimer` (`website_event_track_suggestion.js:44-51`): above 1 the
 * timer counts down and displays the new value with Odoo's leading space; at
 * 1 or below the page redirects and the timer is left as is.
 */
export function nextSuggestionTimer(timer: number): SuggestionTimerNext {
  if (timer > 1) {
    return { timer: timer - 1, label: ` ${timer - 1}`, redirect: false };
  }
  return { timer, label: null, redirect: true };
}
