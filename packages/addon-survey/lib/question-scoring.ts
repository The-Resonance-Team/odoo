// Pure ports of survey.question and survey.question.answer scoring bits.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned
// 67611077d3ee). The ORM recompute triggers stay in the caller.

import type { QuestionType, ScoringType } from './types';

export interface ScoredQuestionInput {
  readonly isScoredQuestion: boolean | null;
  readonly scoringType: ScoringType;
  readonly questionType: QuestionType;
  readonly answerDate: string | null;
  readonly answerDatetime: string | null;
  readonly answerNumericalBox: number | null;
  readonly suggestedAnswerIsCorrect: readonly boolean[];
}

/**
 * `_compute_is_scored_question` (survey_question.py:384-404): a missing
 * value or a no-scoring survey is not scored; date, datetime and a non-zero
 * numerical answer are scored from their correct answer; choice questions
 * are scored when any suggested answer is correct; other types are not.
 */
export function computeIsScoredQuestion(input: ScoredQuestionInput): boolean {
  if (input.isScoredQuestion === null || input.scoringType === 'no_scoring') {
    return false;
  }
  if (input.questionType === 'date') {
    return input.answerDate !== null && input.answerDate !== '';
  }
  if (input.questionType === 'datetime') {
    return input.answerDatetime !== null && input.answerDatetime !== '';
  }
  if (input.questionType === 'numerical_box') {
    return input.answerNumericalBox !== null && input.answerNumericalBox !== 0;
  }
  if (input.questionType === 'simple_choice' || input.questionType === 'multiple_choice') {
    return input.suggestedAnswerIsCorrect.some(Boolean);
  }
  return false;
}

/** A domain leaf is Odoo's `(field, operator, value)` tuple. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain: leaves mixed with the `&`, `|` and `!` operators. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

export interface SuggestedAnswerDomainInput {
  readonly questionType: QuestionType;
  readonly questionId: bigint;
  readonly suggestedAnswerId: bigint;
  readonly matrixRowId: bigint | null;
}

/**
 * `survey.question.answer._get_answer_matching_domain`
 * (survey_question.py:936-942): the domain matching a suggested answer, with
 * the matrix row for a matrix question, and empty for other question types.
 */
export function getSuggestedAnswerMatchingDomain(input: SuggestedAnswerDomainInput): Domain {
  if (input.questionType === 'matrix') {
    return [
      '&',
      '&',
      ['question_id', '=', input.questionId],
      ['matrix_row_id', '=', input.matrixRowId],
      ['suggested_answer_id', '=', input.suggestedAnswerId],
    ];
  }
  if (input.questionType === 'multiple_choice' || input.questionType === 'simple_choice') {
    return [
      '&',
      ['question_id', '=', input.questionId],
      ['suggested_answer_id', '=', input.suggestedAnswerId],
    ];
  }
  return [];
}
