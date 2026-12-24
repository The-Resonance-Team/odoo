// Pure ports of the website_event_track_quiz quiz controller decisions.
// Source: odoo-old/addons/website_event_track_quiz/controllers/event_track_quiz.py
// (pinned 67611077d3ee):
//   event_track_quiz_submit :16-47
//   quiz_reset              :49-63
//   _get_quiz_answers_details :65-81
// The routes, `_fetch_track`, `_get_event_track_visitors`, the sudo search,
// the write and the Forbidden response stay with the caller.

export interface QuizAnswerDetail {
  readonly id: bigint;
  readonly questionId: bigint;
  readonly awardedPoints: number;
  readonly isCorrect: boolean;
  readonly comment: string | null;
  /** `answer.question_id.correct_answer_id.text_value`; null when empty. */
  readonly correctAnswerText: string | null;
}

export type QuizAnswersDetails =
  | { readonly error: 'quiz_incomplete' }
  | {
      readonly userAnswers: readonly QuizAnswerDetail[];
      readonly points: number;
    };

/**
 * `_get_quiz_answers_details` (:65-81): one answer per question is required
 * (Odoo compares the unique question ids with the quiz question count); the
 * points are the sum of the awarded points. `answers` are the rows the sudo
 * search returned for this quiz.
 */
export function getQuizAnswersDetails(values: {
  readonly questionsCount: number;
  readonly answers: readonly QuizAnswerDetail[];
}): QuizAnswersDetails {
  const questionIds = new Set(values.answers.map((answer) => answer.questionId));
  if (questionIds.size !== values.questionsCount) {
    return { error: 'quiz_incomplete' };
  }
  return {
    userAnswers: values.answers,
    points: values.answers.reduce((sum, answer) => sum + answer.awardedPoints, 0),
  };
}

export interface QuizSubmitResultAnswer {
  readonly awardedPoints: number;
  readonly correctAnswer: string | null;
  readonly isCorrect: boolean;
  readonly comment: string | null;
}

export interface QuizSubmitResult {
  /** Keyed by the question id, as the JSON-RPC response object is. */
  readonly answers: Readonly<Record<string, QuizSubmitResultAnswer>>;
  readonly quizCompleted: true;
  readonly quizPoints: number;
}

export type QuizSubmitPlan =
  | { readonly error: 'track_quiz_done' | 'quiz_incomplete' }
  | {
      readonly write: { readonly quizCompleted: true; readonly quizPoints: number };
      readonly result: QuizSubmitResult;
    };

/**
 * `event_track_quiz_submit` (:17-47): a completed quiz refuses a resubmission;
 * incomplete answers return their error; otherwise the visitor is marked
 * completed with the points and the correction is returned.
 */
export function planQuizSubmit(values: {
  readonly quizCompleted: boolean;
  readonly answersDetails: QuizAnswersDetails;
}): QuizSubmitPlan {
  if (values.quizCompleted) {
    return { error: 'track_quiz_done' };
  }
  if ('error' in values.answersDetails) {
    return { error: values.answersDetails.error };
  }
  const points = values.answersDetails.points;
  const answers: Record<string, QuizSubmitResultAnswer> = {};
  for (const answer of values.answersDetails.userAnswers) {
    answers[String(answer.questionId)] = {
      awardedPoints: answer.awardedPoints,
      correctAnswer: answer.correctAnswerText,
      isCorrect: answer.isCorrect,
      comment: answer.comment,
    };
  }
  return {
    write: { quizCompleted: true, quizPoints: points },
    result: { answers, quizCompleted: true, quizPoints: points },
  };
}

/** The write of `quiz_reset` (:60-63). */
export const QUIZ_RESET_VALUES = { quizCompleted: false, quizPoints: 0 } as const;

/**
 * `quiz_reset` permission (:56-57): event managers may always reset, other
 * users only when the quiz is repeatable. The caller raises Forbidden when
 * this is false.
 */
export function canResetQuiz(values: {
  readonly isEventManager: boolean;
  readonly repeatable: boolean;
}): boolean {
  return values.isEventManager || values.repeatable;
}
