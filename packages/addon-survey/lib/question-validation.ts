// Pure ports of survey.question answer validation.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   validate_question       :456-490
//   _validate_char_box      :492-504
//   _validate_numerical_box :506-517
//   _validate_date          :519-541
//   _validate_choice        :543-563
//   _validate_matrix        :565-573
//   _validate_scale         :575-580
//   _are_valid_answers      :582-588
// Odoo returns {question.id: error}; one question at a time here, so the port
// returns the error message (or null) and the caller keys it by question id.

import { emailNormalize } from './email';
import { asAnswerList, parseDate, parseDatetime, toFloat, toInt } from './question-answer-values';
import type { QuestionType } from './types';

export type QuestionAnswerInput =
  | string
  | number
  | readonly number[]
  | Readonly<Record<number, readonly number[]>>
  | null
  | undefined;

export interface QuestionValidationValues {
  readonly id: number;
  readonly questionType: QuestionType;
  readonly constrMandatory: boolean;
  readonly constrErrorMsg: string | null;
  /** `survey_id.users_can_go_back`. */
  readonly surveyUsersCanGoBack: boolean;
  readonly validationEmail: boolean;
  readonly validationRequired: boolean;
  readonly validationLengthMin: number;
  readonly validationLengthMax: number;
  readonly validationErrorMsg: string | null;
  readonly validationMinFloatValue: number;
  readonly validationMaxFloatValue: number;
  /** ISO date, `YYYY-MM-DD`, or null. */
  readonly validationMinDate: string | null;
  readonly validationMaxDate: string | null;
  /** Odoo datetime string, `YYYY-MM-DD HH:MM:SS`, or null. */
  readonly validationMinDatetime: string | null;
  readonly validationMaxDatetime: string | null;
  readonly commentCountAsAnswer: boolean;
  readonly suggestedAnswerIds: readonly number[];
  readonly matrixRowIds: readonly number[];
}

const MANDATORY_MESSAGE = 'This question requires an answer.';
const INVALID_MESSAGE = 'The answer you entered is not valid.';

export function validateQuestion(
  values: QuestionValidationValues,
  answer: QuestionAnswerInput,
  comment: string | null = null,
): string | null {
  let normalized = answer;
  if (typeof normalized === 'string') {
    normalized = normalized.trim();
  }
  const empty = !normalized;
  if (
    empty &&
    values.questionType !== 'simple_choice' &&
    values.questionType !== 'multiple_choice'
  ) {
    if (values.constrMandatory && !values.surveyUsersCanGoBack) {
      return values.constrErrorMsg || MANDATORY_MESSAGE;
    }
  } else {
    switch (values.questionType) {
      case 'char_box':
        return validateCharBox(values, String(normalized ?? ''));
      case 'numerical_box':
        return validateNumericalBox(values, normalized);
      case 'date':
      case 'datetime':
        return validateDate(values, normalized);
      case 'simple_choice':
      case 'multiple_choice':
        return validateChoice(values, normalized, comment);
      case 'matrix':
        return validateMatrix(values, normalized);
      case 'scale':
        return validateScale(values, normalized);
      default:
        break;
    }
  }
  return null;
}

/** `_validate_char_box` (survey_question.py:492-504). */
export function validateCharBox(values: QuestionValidationValues, answer: string): string | null {
  if (values.validationEmail && !emailNormalize(answer)) {
    return 'This answer must be an email address';
  }
  if (values.validationRequired) {
    if (
      !(values.validationLengthMin <= answer.length && answer.length <= values.validationLengthMax)
    ) {
      return values.validationErrorMsg || INVALID_MESSAGE;
    }
  }
  return null;
}

/** `_validate_numerical_box` (survey_question.py:506-517). */
export function validateNumericalBox(
  values: QuestionValidationValues,
  answer: QuestionAnswerInput,
): string | null {
  const floatAnswer = toFloat(answer);
  if (floatAnswer === null) {
    return 'This is not a number';
  }
  if (values.validationRequired) {
    if (
      !(
        values.validationMinFloatValue <= floatAnswer &&
        floatAnswer <= values.validationMaxFloatValue
      )
    ) {
      return values.validationErrorMsg || INVALID_MESSAGE;
    }
  }
  return null;
}

/** `_validate_date` (survey_question.py:519-541). */
export function validateDate(
  values: QuestionValidationValues,
  answer: QuestionAnswerInput,
): string | null {
  const isDatetime = values.questionType === 'datetime';
  const text = typeof answer === 'string' ? answer : String(answer ?? '');
  const parsed = isDatetime ? parseDatetime(text) : parseDate(text);
  if (parsed === null) {
    return 'This is not a date';
  }
  if (values.validationRequired) {
    const min = isDatetime
      ? parseDatetime(values.validationMinDatetime)
      : parseDate(values.validationMinDate);
    const max = isDatetime
      ? parseDatetime(values.validationMaxDatetime)
      : parseDate(values.validationMaxDate);
    if (
      (min !== null && max !== null && !(min <= parsed && parsed <= max)) ||
      (min !== null && !(min <= parsed)) ||
      (max !== null && !(parsed <= max))
    ) {
      return values.validationErrorMsg || INVALID_MESSAGE;
    }
  }
  return null;
}

/**
 * `_validate_choice` (survey_question.py:543-563): a mandatory question needs
 * an answer (a comment can count), a simple choice accepts only one, and every
 * selected id must belong to the question.
 */
export function validateChoice(
  values: QuestionValidationValues,
  answer: QuestionAnswerInput,
  comment: string | null,
): string | null {
  const answers = asAnswerList(answer);
  let validAnswersCount = answers.length;
  if (comment && values.commentCountAsAnswer) {
    validAnswersCount += 1;
  }
  if (validAnswersCount === 0 && values.constrMandatory && !values.surveyUsersCanGoBack) {
    return values.constrErrorMsg || MANDATORY_MESSAGE;
  }
  if (validAnswersCount > 1 && values.questionType === 'simple_choice') {
    return 'For this question, you can only select one answer.';
  }
  if (!areValidAnswers(answers, values.suggestedAnswerIds)) {
    return INVALID_MESSAGE;
  }
  return null;
}

/** `_validate_matrix` (survey_question.py:565-573). */
export function validateMatrix(
  values: QuestionValidationValues,
  answers: QuestionAnswerInput,
): string | null {
  const rows =
    answers && typeof answers === 'object' && !Array.isArray(answers)
      ? Object.values(answers as Readonly<Record<number, readonly number[]>>)
      : [];
  if (values.constrMandatory && values.matrixRowIds.length !== rows.length) {
    return values.constrErrorMsg || MANDATORY_MESSAGE;
  }
  if (
    !areValidAnswers(asAnswerList(answers), values.matrixRowIds) ||
    rows.some((rowAnswers) => !areValidAnswers(rowAnswers, values.suggestedAnswerIds))
  ) {
    return INVALID_MESSAGE;
  }
  return null;
}

/** `_validate_scale` (survey_question.py:575-580). */
export function validateScale(
  values: QuestionValidationValues,
  answer: QuestionAnswerInput,
): string | null {
  if (!values.surveyUsersCanGoBack && values.constrMandatory && !answer) {
    return values.constrErrorMsg || MANDATORY_MESSAGE;
  }
  return null;
}

/**
 * `_are_valid_answers` (survey_question.py:582-588): ids are integers, unique
 * and all belonging to the question's answers. Non-integer input is invalid.
 */
export function areValidAnswers(
  answerIds: readonly unknown[],
  questionAnswers: readonly number[],
): boolean {
  const parsed: number[] = [];
  for (const answerId of answerIds) {
    const value = toInt(answerId);
    if (value === null) {
      return false;
    }
    parsed.push(value);
  }
  const unique = new Set(parsed);
  const allowed = new Set(questionAnswers);
  return unique.size === parsed.length && parsed.every((value) => allowed.has(value));
}
