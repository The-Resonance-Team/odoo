// Pure ports of survey.question triggering, scoring and parameter onchanges.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   _compute_allowed_triggering_question_ids :340-377
//   _compute_triggering_question_ids    :380-382
//   _compute_is_scored_question         :385-406
//   _onchange_validation_parameters     :409-424

import type { QuestionType, ScoringType } from './types';

export interface TriggeringQuestionCandidate {
  readonly id: number;
  readonly surveyId: number | null;
  readonly sequence: number;
}

export interface AllowedTriggeringValues {
  /** `question._origin.id`; null for a new question. */
  readonly questionId: number | null;
  /** `question.survey_id._origin.id`. */
  readonly surveyId: number | null;
  /** The database sequence of an existing question. */
  readonly sequence: number;
  /** Questions matching Odoo's search: not a page, choice type, has answers, same survey set. */
  readonly possibleTriggerQuestions: readonly TriggeringQuestionCandidate[];
  /** `triggering_answer_ids.question_id` ids. */
  readonly triggeringQuestionIds: readonly number[];
}

export interface AllowedTriggeringResult {
  readonly allowedTriggeringQuestionIds: number[];
  readonly isPlacedBeforeTrigger: boolean;
}

/**
 * `_compute_allowed_triggering_question_ids` (survey_question.py:340-377):
 * a new question may use any possible trigger of its survey; an existing one
 * only earlier questions (sequence, then id). A question whose triggers are
 * not all allowed is misplaced. Odoo reads the stored sequence with SQL
 * because the client sequence can be stale; the caller passes it.
 */
export function computeAllowedTriggeringQuestionIds(
  values: AllowedTriggeringValues,
): AllowedTriggeringResult {
  if (!values.questionId) {
    return {
      allowedTriggeringQuestionIds: values.possibleTriggerQuestions
        .filter((candidate) => candidate.surveyId === values.surveyId)
        .map((candidate) => candidate.id),
      isPlacedBeforeTrigger: false,
    };
  }
  const questionId = values.questionId;
  const allowed = values.possibleTriggerQuestions.filter(
    (candidate) =>
      candidate.surveyId === values.surveyId &&
      (candidate.sequence < values.sequence ||
        (candidate.sequence === values.sequence && candidate.id < questionId)),
  );
  const allowedIds = allowed.map((candidate) => candidate.id);
  return {
    allowedTriggeringQuestionIds: allowedIds,
    isPlacedBeforeTrigger: values.triggeringQuestionIds.some((id) => !allowedIds.includes(id)),
  };
}

/**
 * `_compute_triggering_question_ids` (survey_question.py:380-382): the
 * questions owning the triggering answers, deduplicated. Odoo returns a
 * recordset in survey.question order; this port keeps first-seen order.
 */
export function computeTriggeringQuestionIds(
  triggeringAnswers: readonly { readonly questionId: number | null }[],
): number[] {
  const result: number[] = [];
  for (const answer of triggeringAnswers) {
    if (answer.questionId !== null && !result.includes(answer.questionId)) {
      result.push(answer.questionId);
    }
  }
  return result;
}

export interface IsScoredQuestionValues {
  readonly isScoredQuestion: boolean | null;
  readonly scoringType: ScoringType | null;
  readonly questionType: QuestionType | null;
  readonly answerDate: string | null;
  readonly answerDatetime: string | null;
  readonly answerNumericalBox: number | null;
  readonly suggestedAnswerIsCorrect: readonly boolean[];
}

/**
 * `_compute_is_scored_question` (survey_question.py:385-406): no scoring on
 * unscored surveys; date/datetime need a correct answer; a non-zero numerical
 * answer scores; choice questions score when any suggested answer is correct;
 * other types do not score.
 */
export function computeIsScoredQuestion(values: IsScoredQuestionValues): boolean {
  if (values.isScoredQuestion === null || values.scoringType === 'no_scoring') {
    return false;
  }
  switch (values.questionType) {
    case 'date':
      return Boolean(values.answerDate);
    case 'datetime':
      return Boolean(values.answerDatetime);
    case 'numerical_box':
      return Boolean(values.answerNumericalBox);
    case 'simple_choice':
    case 'multiple_choice':
      return values.suggestedAnswerIsCorrect.some(Boolean);
    default:
      return false;
  }
}

export interface ValidationParameterValues {
  readonly validationEmail: boolean;
  readonly validationLengthMin: number;
  readonly validationLengthMax: number;
  readonly validationMinDate: string | null;
  readonly validationMaxDate: string | null;
  readonly validationMinDatetime: string | null;
  readonly validationMaxDatetime: string | null;
  readonly validationMinFloatValue: number;
  readonly validationMaxFloatValue: number;
}

/**
 * `_onchange_validation_parameters` (survey_question.py:409-424): no
 * parameter stays set but invisible after the question type changes.
 */
export function onchangeValidationParameters(): ValidationParameterValues {
  return {
    validationEmail: false,
    validationLengthMin: 0,
    validationLengthMax: 0,
    validationMinDate: null,
    validationMaxDate: null,
    validationMinDatetime: null,
    validationMaxDatetime: null,
    validationMinFloatValue: 0,
    validationMaxFloatValue: 0,
  };
}
