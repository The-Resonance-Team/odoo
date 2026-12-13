// Pure ports of survey.question.answer display and domain helpers.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   MAX_ANSWER_NAME_LENGTH   :871
//   _compute_display_name    :895-916
//   _compute_value_label     :919-927
//   _check_question_not_empty:930-934
//   _get_answer_matching_domain:936-942
// Odoo 20 has no survey_question_answer.py: the model lives at the bottom of
// survey_question.py. The ORM stays in the caller.

import type { QuestionType } from './types';
import { shorten } from './textwrap';

/** MAX_ANSWER_NAME_LENGTH (survey_question.py:871): client dropdown limit. */
export const MAX_ANSWER_NAME_LENGTH = 90;

export interface AnswerDisplayNameValues {
  readonly valueLabel: string;
  readonly questionId: number | null;
  readonly questionType: QuestionType | null;
  readonly questionTitle: string | null;
}

/**
 * `_compute_display_name` (survey_question.py:895-916): "Question title :
 * Answer label", elided to MAX_ANSWER_NAME_LENGTH. Matrix answers and answers
 * without a question show only the label. Translations of the fallback
 * "[Question Title]" are not ported.
 */
export function computeAnswerDisplayName(values: AnswerDisplayNameValues): string {
  const answerLabel = values.valueLabel;
  if (!values.questionId || values.questionType === 'matrix') {
    return answerLabel;
  }
  const title = values.questionTitle || '[Question Title]';
  const nExtraCharacters = title.length + answerLabel.length + 3 - MAX_ANSWER_NAME_LENGTH;
  if (nExtraCharacters <= 0) {
    return `${title} : ${answerLabel}`;
  }
  return shorten(
    `${shorten(title, Math.max(30, title.length - nExtraCharacters), '...')} : ${answerLabel}`,
    MAX_ANSWER_NAME_LENGTH,
    '...',
  );
}

export interface AnswerValueLabelValues {
  readonly value: string | null;
  readonly questionId: number | null;
  readonly answerId: number | null;
  /** `question_id.suggested_answer_ids` ids, in record order. */
  readonly suggestedAnswerIds: readonly number[];
}

/**
 * `_compute_value_label` (survey_question.py:919-927): the value itself, or
 * A/B/C... by answer index (up to Z) when the answer only has an image.
 * Odoo raises if the answer is missing from the question; the caller keeps
 * that invariant.
 */
export function computeValueLabel(values: AnswerValueLabelValues): string {
  if (!values.value && values.questionId && values.answerId) {
    const answerIndex = values.suggestedAnswerIds.indexOf(values.answerId);
    return answerIndex >= 0 && answerIndex < 27 ? String.fromCharCode(65 + answerIndex) : '';
  }
  return values.value || '';
}

export interface AnswerQuestionValues {
  readonly questionId: number | null;
  readonly matrixQuestionId: number | null;
}

/**
 * `_check_question_not_empty` (survey_question.py:930-934): exactly one of
 * question_id and matrix_question_id is set. Returns the ValidationError
 * message, or null.
 */
export function checkQuestionNotEmpty(values: AnswerQuestionValues): string | null {
  const hasQuestion = Boolean(values.questionId);
  const hasMatrixQuestion = Boolean(values.matrixQuestionId);
  if (hasQuestion === hasMatrixQuestion) {
    return 'A label must be attached to only one question.';
  }
  return null;
}

/** Odoo domain elements: a leaf triple or an operator string. */
export type AnswerDomain = readonly (string | readonly [string, string, unknown])[];

export interface AnswerMatchingDomainValues {
  readonly questionType: QuestionType | null;
  readonly questionId: number | null;
  readonly answerId: number | null;
  readonly rowId: number | null;
}

/**
 * `_get_answer_matching_domain` (survey_question.py:936-942): the domain that
 * finds answer lines matching this suggested answer (and matrix row).
 */
export function getAnswerMatchingDomain(values: AnswerMatchingDomainValues): AnswerDomain {
  if (values.questionType === 'matrix') {
    return [
      '&',
      '&',
      ['question_id', '=', values.questionId],
      ['matrix_row_id', '=', values.rowId],
      ['suggested_answer_id', '=', values.answerId],
    ];
  }
  if (values.questionType === 'multiple_choice' || values.questionType === 'simple_choice') {
    return [
      '&',
      ['question_id', '=', values.questionId],
      ['suggested_answer_id', '=', values.answerId],
    ];
  }
  return [];
}

/** Field defaults of survey.question.answer (survey_question.py:877). */
export const ANSWER_DEFAULTS = Object.freeze({ sequence: 10 });
