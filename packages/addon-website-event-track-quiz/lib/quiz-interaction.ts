// Pure ports of the website_event_track_quiz public interaction helpers.
// Source: odoo-old/addons/website_event_track_quiz/static/src/interactions/quiz.js
// (pinned 67611077d3ee):
//   setup track data      :38-50
//   alertShow message     :76-82
//   onSubmitQuizClick     :169-187
// The DOM queries, the rendering, the notification service and the rpc stay
// with the caller. leaderboard.js only scrolls the DOM into view and has no
// pure part.

/** `track` built from the `.o_quiz_js_quiz` dataset (:41-50). */
export interface QuizTrackData {
  readonly id: number;
  readonly name: string;
  readonly eventId: number | '';
  readonly completed: string | boolean;
  readonly isMember: string | boolean;
  readonly progressBar: string | boolean;
  readonly isEventUser: string | boolean;
  readonly repeatable: string | boolean;
}

/**
 * `setup` track parsing (:41-50): the dataset is a map of strings, missing
 * attributes fall back to Odoo's defaults and ids are parsed as ints. The
 * template writes `data-completed="0"` when not completed, a truthy string in
 * JavaScript; this is ported as written.
 */
export function parseQuizTrackData(
  dataset: Readonly<Record<string, string | undefined>>,
): QuizTrackData {
  return {
    id: Number.parseInt(dataset.id ?? '', 10) || 0,
    name: dataset.name || '',
    eventId: Number.parseInt(dataset.eventId ?? '', 10) || '',
    completed: dataset.completed || false,
    isMember: dataset.isMember || false,
    progressBar: dataset.progressBar || false,
    isEventUser: dataset.isEventUser || false,
    repeatable: dataset.repeatable || false,
  };
}

/**
 * `alertShow` message choice (:77-82). The server sends `track_quiz_done` but
 * the interaction checks `quiz_done`, so a completed quiz shows the generic
 * message; ported as written.
 */
export function quizAlertMessage(alertCode: string | null | undefined): string {
  if (alertCode === 'quiz_incomplete') {
    return 'All questions must be answered!';
  }
  if (alertCode === 'quiz_done') {
    return 'This quiz is already done. Retaking it is not possible.';
  }
  return 'There was an error validating this quiz.';
}

export interface QuizSubmitData {
  readonly error?: string;
  readonly quiz_completed?: boolean;
  readonly quiz_points?: number;
  readonly [key: string]: unknown;
}

/**
 * `onSubmitQuizClick` non-DOM part (:175-186): an error leaves the state
 * untouched; a result is merged into the quiz with `quizPointsGained` set, and
 * a completed result marks the track completed. Odoo mutates both objects; the
 * port returns new ones.
 */
export function applyQuizSubmitResult<
  Track extends { readonly completed: unknown },
  Quiz extends Record<string, unknown>,
>(
  track: Track,
  quiz: Quiz,
  data: QuizSubmitData,
): {
  readonly track: Track;
  readonly quiz: Quiz & QuizSubmitData & { quizPointsGained?: number };
  readonly error: string | null;
} {
  if (data.error) {
    return { track, quiz, error: data.error };
  }
  const updatedQuiz = { ...quiz, ...data, quizPointsGained: data.quiz_points };
  const updatedTrack = data.quiz_completed ? { ...track, completed: data.quiz_completed } : track;
  return { track: updatedTrack, quiz: updatedQuiz, error: null };
}
