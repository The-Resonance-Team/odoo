// Pure ports of survey.user_input.line answer computes and checks.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee). The ORM writes stay in the caller.

import { pythonRound } from './python-round';
import type { Domain, SuggestedAnswerDomainInput } from './question-scoring';
import { getSuggestedAnswerMatchingDomain } from './question-scoring';
import type { AnswerType, QuestionType } from './types';

/** The value fields of one survey.user_input.line. */
export interface AnswerValueFields {
  readonly answerType: AnswerType | null;
  readonly valueCharBox: string | null;
  readonly valueTextBox: string | null;
  readonly valueNumericalBox: number | null;
  readonly valueScale: number | null;
  readonly valueDate: string | null;
  readonly valueDatetime: string | null;
  readonly suggestedAnswerValue: string | null;
}

export interface AnswerLineValues extends AnswerValueFields {
  readonly skipped: boolean;
  readonly suggestedAnswerId: bigint | null;
  readonly suggestedAnswerScore: number;
  readonly suggestedAnswerIsCorrect: boolean;
}

export interface AnswerQuestionValues {
  readonly id: bigint;
  readonly questionType: QuestionType;
  readonly answerScore: number;
  readonly answerNumericalBox: number | null;
  readonly answerDate: string | null;
  readonly answerDatetime: string | null;
  readonly isTimeLimited: boolean;
  readonly timeLimit: number;
}

export interface SessionAnswerContext {
  readonly speedRating: boolean;
  readonly isSessionAnswer: boolean;
  readonly sessionQuestionId: bigint | null;
  readonly sessionQuestionStartTime: string;
}

export interface AnswerScoreContext {
  /** The current datetime, injected so the function stays pure. */
  readonly now: string;
  readonly session: SessionAnswerContext | null;
}

export interface AnswerScoreValues {
  readonly answerIsCorrect: boolean;
  readonly answerScore: number;
}

function answerValueForType(
  line: AnswerValueFields,
  answerType: AnswerType,
): string | number | null {
  switch (answerType) {
    case 'char_box':
      return line.valueCharBox;
    case 'text_box':
      return line.valueTextBox;
    case 'numerical_box':
      return line.valueNumericalBox;
    case 'scale':
      return line.valueScale;
    case 'date':
      return line.valueDate;
    case 'datetime':
      return line.valueDatetime;
    case 'suggestion':
      return line.suggestedAnswerValue;
  }
}

/**
 * `_compute_answer_score` (survey_user_input.py:784-846): a choice line takes
 * the score and correctness of its suggested answer; a date, datetime or
 * numerical line scores the question score when it equals the correct answer
 * (a zero answer stays unscored, as Python's truthiness does). In a speed
 * rated session the score is halved when the time limit elapsed or the
 * question is no longer the session question, and otherwise linearly reduced
 * from 100% at 2 seconds to 50% at the time limit. Dates are ISO strings the
 * caller normalizes.
 */
export function computeAnswerScore(
  line: AnswerLineValues,
  question: AnswerQuestionValues,
  context: AnswerScoreContext,
): AnswerScoreValues {
  let answerIsCorrect = false;
  let answerScore = 0;

  if (line.answerType !== null) {
    if (question.questionType === 'simple_choice' || question.questionType === 'multiple_choice') {
      if (line.answerType === 'suggestion' && line.suggestedAnswerId !== null) {
        answerScore = line.suggestedAnswerScore;
        answerIsCorrect = line.suggestedAnswerIsCorrect;
      }
    } else if (
      question.questionType === 'date' ||
      question.questionType === 'datetime' ||
      question.questionType === 'numerical_box'
    ) {
      const answer = answerValueForType(line, line.answerType);
      const expected =
        question.questionType === 'numerical_box'
          ? question.answerNumericalBox
          : question.questionType === 'date'
            ? question.answerDate
            : question.answerDatetime;
      if (answer && answer === expected) {
        answerIsCorrect = true;
        answerScore = question.answerScore;
      }
    }
  }

  const session = context.session;
  if (
    answerScore > 0 &&
    session !== null &&
    session.speedRating &&
    session.isSessionAnswer &&
    question.isTimeLimited
  ) {
    const maxScoreDelay = 2;
    const timeLimit = question.timeLimit;
    const secondsToAnswer =
      (Date.parse(context.now) - Date.parse(session.sessionQuestionStartTime)) / 1000;
    const questionRemainingTime = timeLimit - secondsToAnswer;
    if (questionRemainingTime < 0 || question.id !== session.sessionQuestionId) {
      answerScore /= 2;
    } else if (secondsToAnswer > maxScoreDelay) {
      const scoreProportion = (timeLimit - secondsToAnswer) / (timeLimit - maxScoreDelay);
      answerScore = (answerScore / 2) * (1 + scoreProportion);
    }
  }

  return { answerIsCorrect, answerScore };
}

export interface AnswerTypeCheckValues {
  readonly answerType: AnswerType | null;
  readonly skipped: boolean;
  readonly valueCharBox: string | null;
  readonly valueTextBox: string | null;
  readonly valueNumericalBox: number | null;
  readonly valueScale: number | null;
  readonly valueDate: string | null;
  readonly valueDatetime: string | null;
  readonly suggestedAnswerId: bigint | null;
}

/**
 * `_check_answer_type_skipped` (survey_user_input.py:847-867): the error
 * message, or null. A line is either skipped or answered, never both; a zero
 * numerical or scale value is allowed; an answered line must hold a value of
 * its answer type. Odoo raises ValidationError; the caller decides.
 */
export function checkAnswerTypeSkipped(line: AnswerTypeCheckValues): string | null {
  if (line.skipped === (line.answerType !== null)) {
    return 'A question can either be skipped or answered, not both.';
  }
  if (line.answerType === 'numerical_box' && pythonRound(line.valueNumericalBox ?? 0, 6) === 0) {
    return null;
  }
  if (line.answerType === 'scale' && (line.valueScale ?? 0) === 0) {
    return null;
  }

  const value =
    line.answerType === 'suggestion'
      ? line.suggestedAnswerId
      : line.answerType === null
        ? null
        : answerValueForType({ ...line, suggestedAnswerValue: null }, line.answerType);
  if (line.answerType !== null && !value) {
    return 'The answer must be in the right type';
  }
  return null;
}

/** `_get_answer_value` (survey_user_input.py:892-907). */
export function getAnswerValue(line: AnswerValueFields): string | number | null {
  if (line.answerType === null) {
    return null;
  }
  return answerValueForType(line, line.answerType);
}

export interface AnswerMatchingInput extends AnswerValueFields {
  readonly questionId: bigint;
  readonly suggestedAnswer: SuggestedAnswerDomainInput | null;
}

const VALUE_FIELDS = {
  char_box: 'value_char_box',
  text_box: 'value_text_box',
  numerical_box: 'value_numerical_box',
  scale: 'value_scale',
  date: 'value_date',
  datetime: 'value_datetime',
} as const;

/**
 * `_get_answer_matching_domain` (survey_user_input.py:869-890): the domain
 * matching an existing answer line, or null when Odoo falls through (no
 * answer type, or a suggestion without its suggested answer). Text answers
 * match with ilike, the others with equality, and a suggested answer delegates
 * to its own domain.
 */
export function getAnswerMatchingDomain(input: AnswerMatchingInput): Domain | null {
  const { answerType } = input;
  if (
    answerType === 'char_box' ||
    answerType === 'text_box' ||
    answerType === 'numerical_box' ||
    answerType === 'scale' ||
    answerType === 'date' ||
    answerType === 'datetime'
  ) {
    const operator = answerType === 'char_box' || answerType === 'text_box' ? 'ilike' : '=';
    return [
      '&',
      ['question_id', '=', input.questionId],
      [VALUE_FIELDS[answerType], operator, getAnswerValue(input)],
    ];
  }
  if (answerType === 'suggestion' && input.suggestedAnswer !== null) {
    return getSuggestedAnswerMatchingDomain(input.suggestedAnswer);
  }
  return null;
}
