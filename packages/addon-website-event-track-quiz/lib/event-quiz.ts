// Pure ports of event.quiz, event.quiz.question and event.quiz.answer
// computes, constraint, field lists and defaults.
// Source: odoo-old/addons/website_event_track_quiz/models/event_quiz.py
// (pinned 67611077d3ee):
//   event.quiz fields                :8-19
//   event.quiz.question _order       :25
//   event.quiz.question fields       :27-32
//   _compute_awarded_points          :34-37
//   _compute_correct_answer_id       :39-42
//   _check_answers_integrity         :44-50
//   event.quiz.answer _order/fields  :53-67
// The recordset loops and the ValidationError raise stay with the caller.

/** `event.quiz` fields declared by this addon (:12-19). */
export const EVENT_QUIZ_FIELDS = [
  'name',
  'question_ids',
  'event_track_id',
  'event_id',
  'repeatable',
] as const;

/** `event.quiz.repeatable` has no explicit default: False (:18-19). */
export const EVENT_QUIZ_DEFAULTS = { repeatable: false } as const;

/** `event.quiz.question` fields (:27-32). */
export const EVENT_QUIZ_QUESTION_FIELDS = [
  'name',
  'sequence',
  'quiz_id',
  'correct_answer_id',
  'awarded_points',
  'answer_ids',
] as const;

/** `event.quiz.question._order` (:25). */
export const EVENT_QUIZ_QUESTION_ORDER = 'quiz_id, sequence, id';

/** `event.quiz.answer` fields (:59-67). */
export const EVENT_QUIZ_ANSWER_FIELDS = [
  'sequence',
  'question_id',
  'text_value',
  'is_correct',
  'comment',
  'awarded_points',
] as const;

/** `event.quiz.answer._order` (:57). */
export const EVENT_QUIZ_ANSWER_ORDER = 'question_id, sequence, id';

/** `is_correct` defaults to False and `awarded_points` to 0 (:62, :67). */
export const EVENT_QUIZ_ANSWER_DEFAULTS = { isCorrect: false, awardedPoints: 0 } as const;

export interface QuizAnswerValues {
  readonly id: bigint;
  readonly awardedPoints: number;
  readonly isCorrect: boolean;
}

/**
 * `_compute_awarded_points` (:34-37): a question's points are the sum of all
 * its answers' points, correct or not.
 */
export function computeQuestionAwardedPoints(
  answers: readonly Pick<QuizAnswerValues, 'awardedPoints'>[],
): number {
  return answers.reduce((sum, answer) => sum + answer.awardedPoints, 0);
}

/**
 * `_compute_correct_answer_id` (:39-42): the answers flagged correct. Odoo
 * assigns a recordset to the field; the port returns their ids.
 */
export function computeCorrectAnswerIds(answers: readonly QuizAnswerValues[]): bigint[] {
  return answers.filter((answer) => answer.isCorrect).map((answer) => answer.id);
}

export interface AnswersIntegrityValues {
  readonly questionName: string;
  /** `len(question.answer_ids)`. */
  readonly answerCount: number;
  /** `len(question.correct_answer_id)`. */
  readonly correctAnswerCount: number;
}

/**
 * `_check_answers_integrity` (:44-50): exactly one correct answer and at
 * least two answers in total. Returns the ValidationError message, or null.
 */
export function checkAnswersIntegrity(values: AnswersIntegrityValues): string | null {
  if (values.correctAnswerCount !== 1) {
    return `Question "${values.questionName}" must have 1 correct answer to be valid.`;
  }
  if (values.answerCount < 2) {
    return `Question "${values.questionName}" must have 1 correct answer and at least 1 incorrect answer to be valid.`;
  }
  return null;
}
