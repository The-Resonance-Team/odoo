// Public entry point: pure ports of Odoo 20 website_event_track_live_quiz
// behavior. Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event-track-live-quiz.md maps every method to ported, gap
// or out of scope. The controller route, ORM, QWeb templates, assets and JS
// interaction DOM/rpc/timer side effects are not ported; the pure decisions
// they read are.

export type {
  QuizTrackSuggestionInput,
  TrackSuggestionValues,
  TrackSuggestionCurrentTrack,
  TrackSuggestionTrack,
} from './lib/suggestion';
export {
  enrichTrackSuggestionValues,
  nextTrackButtonClass,
  shouldShowQuizOnSuggestion,
  shouldShowTrackQuizButton,
} from './lib/suggestion';
