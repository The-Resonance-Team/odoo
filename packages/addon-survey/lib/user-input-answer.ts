// Pure ports of survey.user_input.line scoring and checks.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_answer_score       :786-845
//   _check_answer_type_skipped  :847-867
//   _get_answer_matching_domain :869-891
//   _get_answer_value           :892-907
// The ORM field reads/writes and the ValidationError stay in the caller: the
// checks return their message, null when valid.

import type { Domain } from '@odoo/addon-mail';

import type { AnswerType } from './types';
import { floatIsZero } from './round';

export interface SpeedRatingInput {
  /** survey.survey.session_speed_rating. */
  readonly enabled: boolean;
  readonly isSessionAnswer: boolean;
  readonly questionIsTimeLimited: boolean;
  readonly timeLimit: number;
  readonly sessionQuestionStartTime: Date;
  readonly sessionQuestionId: number | null;
  readonly questionId: number;
  readonly now: Date;
}

export interface AnswerScoreInput {
  readonly answerType: AnswerType | null;
  readonly questionType: string;
  /** line.suggested_answer_id when set, with its score and correctness. */
  readonly suggestedAnswer?: { readonly score: number; readonly isCorrect: boolean } | null;
  /** line[f'value_{answer_type}']: number, Date or string. */
  readonly answerValue?: number | Date | string | null;
  readonly questionNumericalBox?: number | null;
  readonly questionDate?: Date | null;
  readonly questionDatetime?: Date | null;
  readonly questionScore: number;
  readonly speedRating?: SpeedRatingInput | null;
}

export interface AnswerScoreValues {
  readonly answerIsCorrect: boolean;
  readonly answerScore: number;
}

function sameValue(left: number | Date | null, right: number | Date | null): boolean {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }
  return left === right;
}

/**
 * _compute_answer_score (:786-845): the answer score and correctness from the
 * question and suggested answer, then the session speed rating (half the
 * score when late or not on the current question, a linear decrease between
 * 2 seconds and the limit otherwise).
 */
export function computeAnswerScore(input: AnswerScoreInput): AnswerScoreValues {
  let answerIsCorrect = false;
  let answerScore = 0;
  if (input.answerType) {
    if (input.questionType === 'simple_choice' || input.questionType === 'multiple_choice') {
      if (input.answerType === 'suggestion' && input.suggestedAnswer) {
        answerScore = input.suggestedAnswer.score;
        answerIsCorrect = input.suggestedAnswer.isCorrect;
      }
    } else if (
      input.questionType === 'date' ||
      input.questionType === 'datetime' ||
      input.questionType === 'numerical_box'
    ) {
      let answer: number | Date | null;
      if (input.answerType === 'numerical_box') {
        answer = typeof input.answerValue === 'number' ? input.answerValue : 0;
      } else if (input.answerType === 'date') {
        answer = input.answerValue instanceof Date ? input.answerValue : null;
      } else if (input.answerType === 'datetime') {
        answer = input.answerValue instanceof Date ? input.answerValue : null;
      } else {
        answer = null;
      }
      let questionAnswer: number | Date | null = null;
      if (input.answerType === 'numerical_box') {
        questionAnswer = input.questionNumericalBox ?? null;
      } else if (input.answerType === 'date') {
        questionAnswer = input.questionDate ?? null;
      } else if (input.answerType === 'datetime') {
        questionAnswer = input.questionDatetime ?? null;
      }
      const isTruthy = typeof answer === 'number' ? answer !== 0 : answer !== null;
      if (isTruthy && sameValue(answer, questionAnswer)) {
        answerIsCorrect = true;
        answerScore = input.questionScore;
      }
    }
  }

  const speed = input.speedRating;
  if (
    speed &&
    answerScore > 0 &&
    speed.enabled &&
    speed.isSessionAnswer &&
    speed.questionIsTimeLimited
  ) {
    const maxScoreDelay = 2;
    const secondsToAnswer = (speed.now.getTime() - speed.sessionQuestionStartTime.getTime()) / 1000;
    const questionRemainingTime = speed.timeLimit - secondsToAnswer;
    if (questionRemainingTime < 0 || speed.questionId !== speed.sessionQuestionId) {
      answerScore /= 2;
    } else if (secondsToAnswer > maxScoreDelay) {
      const scoreProportion =
        (speed.timeLimit - secondsToAnswer) / (speed.timeLimit - maxScoreDelay);
      answerScore = (answerScore / 2) * (1 + scoreProportion);
    }
  }
  return { answerIsCorrect, answerScore };
}

export interface AnswerTypeSkippedInput {
  readonly skipped: boolean;
  readonly answerType: AnswerType | null;
  readonly numericalBox: number | null;
  readonly scale: number | null;
  readonly suggestedAnswerId: number | null;
  readonly charBox: string | null;
  readonly textBox: string | null;
  readonly date: Date | null;
  readonly datetime: Date | null;
}

/**
 * _check_answer_type_skipped (:847-867): the first failing rule as a message,
 * or null. A line is either skipped or answered, a zero numerical or scale
 * answer is allowed, and an answered line needs its matching value.
 */
export function checkAnswerTypeSkipped(input: AnswerTypeSkippedInput): string | null {
  if (input.skipped === Boolean(input.answerType)) {
    return 'A question can either be skipped or answered, not both.';
  }
  if (input.answerType === 'numerical_box' && floatIsZero(input.numericalBox ?? 0, 6)) {
    return null;
  }
  if (input.answerType === 'scale' && (input.scale ?? 0) === 0) {
    return null;
  }
  if (!input.answerType) {
    return null;
  }
  const fieldValue = readAnswerFieldValue(input);
  return fieldValue ? null : 'The answer must be in the right type';
}

function readAnswerFieldValue(input: AnswerTypeSkippedInput): number | string | Date | null {
  switch (input.answerType) {
    case 'suggestion':
      return input.suggestedAnswerId;
    case 'char_box':
      return input.charBox;
    case 'text_box':
      return input.textBox;
    case 'numerical_box':
      return input.numericalBox;
    case 'scale':
      return input.scale;
    case 'date':
      return input.date;
    case 'datetime':
      return input.datetime;
    default:
      return null;
  }
}

export interface SuggestedAnswerRef {
  readonly id: number;
  readonly questionId: number;
  readonly questionType: string;
}

export interface AnswerMatchingDomainInput {
  readonly answerType: AnswerType | null;
  readonly questionId: number;
  readonly answerValue: string | number | Date | null;
  /** survey.user_input.line.suggested_answer_id, with its question. */
  readonly suggestedAnswer: SuggestedAnswerRef | null;
  readonly matrixRowId: number | null;
}

const VALUE_FIELDS: Partial<Record<AnswerType, string>> = {
  char_box: 'value_char_box',
  text_box: 'value_text_box',
  numerical_box: 'value_numerical_box',
  scale: 'value_scale',
  date: 'value_date',
  datetime: 'value_datetime',
};

const VALUE_OPERATORS: Partial<Record<AnswerType, string>> = {
  char_box: 'ilike',
  text_box: 'ilike',
  numerical_box: '=',
  scale: '=',
  date: '=',
  datetime: '=',
};

/**
 * _get_answer_matching_domain (:869-891): the domain that finds an identical
 * answer, through the suggested answer for a choice (its own
 * _get_answer_matching_domain, survey_question.py:936-942). Null when Odoo
 * would fall through (no answer type) or fail (a choice line without its
 * suggested answer).
 */
export function computeAnswerMatchingDomain(input: AnswerMatchingDomainInput): Domain | null {
  if (input.answerType && input.answerType !== 'suggestion') {
    const valueField = VALUE_FIELDS[input.answerType];
    const operator = VALUE_OPERATORS[input.answerType];
    if (!valueField || !operator) {
      return null;
    }
    return ['&', ['question_id', '=', input.questionId], [valueField, operator, input.answerValue]];
  }
  if (input.answerType === 'suggestion' && input.suggestedAnswer) {
    const answer = input.suggestedAnswer;
    if (answer.questionType === 'matrix') {
      return [
        '&',
        '&',
        ['question_id', '=', answer.questionId],
        ['matrix_row_id', '=', input.matrixRowId],
        ['suggested_answer_id', '=', answer.id],
      ];
    }
    if (answer.questionType === 'multiple_choice' || answer.questionType === 'simple_choice') {
      return [
        '&',
        ['question_id', '=', answer.questionId],
        ['suggested_answer_id', '=', answer.id],
      ];
    }
    return [];
  }
  return null;
}

export interface AnswerValueInput {
  readonly answerType: AnswerType | null;
  readonly charBox: string | null;
  readonly textBox: string | null;
  readonly numericalBox: number | null;
  readonly scale: number | null;
  readonly date: Date | null;
  readonly datetime: Date | null;
  readonly suggestedAnswerValue: string | null;
}

/** _get_answer_value (:892-907): the typed answer value, null for Odoo False. */
export function computeAnswerValue(input: AnswerValueInput): string | number | Date | null {
  switch (input.answerType) {
    case 'char_box':
      return input.charBox;
    case 'text_box':
      return input.textBox;
    case 'numerical_box':
      return input.numericalBox;
    case 'scale':
      return input.scale;
    case 'date':
      return input.date;
    case 'datetime':
      return input.datetime;
    case 'suggestion':
      return input.suggestedAnswerValue;
    default:
      return null;
  }
}
