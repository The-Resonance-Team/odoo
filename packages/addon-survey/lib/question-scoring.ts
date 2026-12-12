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
