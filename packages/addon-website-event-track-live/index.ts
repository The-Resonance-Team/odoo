// Public entry point: pure ports of Odoo 20 website_event_track_live.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_event_track_live.md maps every method to ported, gap or
// out of scope.

export type { YoutubeChatInput, YoutubeThumbnailTrack } from './lib/youtube';
export {
  extractYoutubeVideoId,
  isYoutubeChatAvailable,
  selectYoutubeThumbnailTracks,
  youtubeThumbnailUrl,
} from './lib/youtube';

export type { TrackLiveFlags, TrackPageOptions } from './lib/track-page';
export { defaultWidescreenOption, isMobileChatDisabled } from './lib/track-page';

export type {
  CurrentTrackValues,
  ReplaySuggestionValues,
  SuggestedTrackValues,
  SuggestionCover,
  SuggestionCoverInput,
  SuggestionCoverTemplate,
  SuggestionTimerNext,
  TrackLiveDataset,
  TrackSuggestionDomainLeaf,
  TrackSuggestionValues,
} from './lib/track-suggestion';
export {
  NEXT_TRACK_SUGGESTION_FILTER,
  NEXT_TRACK_SUGGESTION_LIMIT,
  nextSuggestionTimer,
  planNextTrackSuggestion,
  planSuggestionCover,
  prepareTrackSuggestionValues,
} from './lib/track-suggestion';

export type { TrackLiveVideoEvent } from './lib/player';
export { YT_PLAYER_STATE, youtubePlayerStateEvent } from './lib/player';
