// Pure ports of Odoo 20 website_event_track_live_quiz decisions.
// Source: odoo-old/addons/website_event_track_live_quiz (pinned 67611077d3ee):
//   controllers/track_live_quiz.py: _prepare_track_suggestion_values :11-15
//   views/event_track_templates_page.xml: quiz button t-if :10
//   static/src/xml/website_event_track_quiz_templates.xml: next-track class :7-12
//   static/src/interactions/quiz.js: submitQuiz :13-21 (class decision)
// The HTTP route, ORM reads, DOM updates, rpc and timer are the caller's.

/** The track fields read by the live-quiz bridge decisions. */
export interface QuizTrackSuggestionInput {
  readonly hasQuiz: boolean;
  readonly isQuizCompleted: boolean;
  readonly isTrackUpcoming?: boolean;
  readonly isTrackLive?: boolean;
  readonly isYoutubeReplay?: boolean;
  /** Truthy when the track has a YouTube video id (a non-empty id string). */
  readonly youtubeVideoId?: string | null;
}

/** The current-track payload the live controller builds. */
export interface TrackSuggestionCurrentTrack {
  readonly name: string;
  readonly websiteImageUrl: string | null;
  readonly showQuiz?: boolean;
}

/** The suggested-track payload the live controller builds. */
export interface TrackSuggestionTrack {
  readonly id: number;
  readonly name: string;
  readonly speakerName: string | null;
  readonly websiteUrl: string;
}

/** The full suggestion payload returned by the live controller. */
export interface TrackSuggestionValues {
  readonly currentTrack: TrackSuggestionCurrentTrack;
  readonly suggestion: TrackSuggestionTrack;
}

/**
 * Controller decision (track_live_quiz.py:13-14): a quiz is offered on the
 * suggestion only when the track has a quiz and the visitor has not completed
 * it.
 */
export function shouldShowQuizOnSuggestion(input: QuizTrackSuggestionInput): boolean {
  return input.hasQuiz && !input.isQuizCompleted;
}

/**
 * _prepare_track_suggestion_values (track_live_quiz.py:11-15): keep the live
 * controller's suggestion payload and add `current_track.show_quiz`.
 */
export function enrichTrackSuggestionValues(
  base: TrackSuggestionValues,
  input: QuizTrackSuggestionInput,
): TrackSuggestionValues {
  return {
    ...base,
    currentTrack: {
      ...base.currentTrack,
      showQuiz: shouldShowQuizOnSuggestion(input),
    },
  };
}

/**
 * event_track_templates_page.xml (:10): the track page shows the quiz button
 * only when a quiz exists, is not completed, the track is not upcoming, and
 * the track is not a live non-replay YouTube stream (a live YouTube track with
 * no replay hides the button until replay is available).
 */
export function shouldShowTrackQuizButton(input: QuizTrackSuggestionInput): boolean {
  if (!input.hasQuiz || input.isQuizCompleted || input.isTrackUpcoming) {
    return false;
  }
  if (input.isTrackLive && !input.isYoutubeReplay && Boolean(input.youtubeVideoId)) {
    return false;
  }
  return true;
}

/**
 * quiz validation template (website_event_track_quiz_templates.xml:7-12) and
 * quiz.js submitQuiz (:16-20): once the quiz is completed the "Next Track"
 * button uses the secondary style, otherwise the light style.
 */
export function nextTrackButtonClass(quizCompleted: boolean): 'btn-secondary' | 'btn-light' {
  return quizCompleted ? 'btn-secondary' : 'btn-light';
}
