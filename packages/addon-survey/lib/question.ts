// Pure ports of survey.question computes, defaults, checks and speed-rating
// plan.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   default_get                          :51-59
//   _check_question_type_for_pages       :237-243
//   _compute_question_placeholder        :247-251
//   _compute_scale_min_label_placeholder :254-256
//   _compute_scale_max_label_placeholder :259-261
//   _compute_background_image           :264-267
//   _compute_background_image_url       :270-289
//   _compute_question_type              :292-295
//   _compute_question_ids               :298-304
//   _compute_page_id                    :307-319
//   _compute_save_as_email              :322-325
//   _compute_save_as_nickname           :328-331
//   _compute_validation_required        :334-337
//   _compute_allowed_triggering_question_ids :340-377
//   _compute_triggering_question_ids    :380-382
//   _compute_is_scored_question         :385-406
//   _onchange_validation_parameters     :409-424
//   _index                              :590-600
//   _update_time_limit_from_survey      :602-630
// The ORM and recordsets stay in the caller; a recordset is one value here.

import type { QuestionType } from './types';

export interface QuestionDefaultGetInput {
  readonly fields: readonly string[];
  /** Values already produced by `super().default_get(fields)`. */
  readonly current?: {
    readonly isTimeLimited?: boolean;
    readonly timeLimit?: number | null;
  };
  readonly surveySessionSpeedRating: boolean;
  readonly surveySessionSpeedRatingTimeLimit: number | null;
}

export interface QuestionDefaultValues {
  readonly isTimeLimited?: boolean;
  readonly timeLimit?: number | null;
}

/**
 * `default_get` (survey_question.py:51-59): an unset time limit on the
 * question takes the survey's live-session speed-rating values. Odoo only
 * sets requested fields that the parent did not already fill.
 */
export function defaultQuestionGet(input: QuestionDefaultGetInput): QuestionDefaultValues {
  const current = input.current ?? {};
  const result: { isTimeLimited?: boolean; timeLimit?: number | null } = {};
  if (input.fields.includes('is_time_limited') && current.isTimeLimited === undefined) {
    result.isTimeLimited = input.surveySessionSpeedRating;
  }
  if (input.fields.includes('time_limit') && current.timeLimit === undefined) {
    result.timeLimit = input.surveySessionSpeedRatingTimeLimit;
  }
  return result;
}

export interface PageQuestionValues {
  readonly isPage: boolean;
  readonly questionType: QuestionType | null;
  readonly title: string;
}

/**
 * `_check_question_type_for_pages` (survey_question.py:237-243): a page has
 * no question type. Returns the ValidationError message, or null.
 */
export function checkQuestionTypeForPages(questions: readonly PageQuestionValues[]): string | null {
  const invalid = questions.filter((question) => question.isPage && question.questionType);
  if (invalid.length === 0) {
    return null;
  }
  return `Question type should be empty for these pages: ${invalid.map((question) => question.title).join(', ')}`;
}

/**
 * `_compute_question_placeholder` (survey_question.py:247-251): choice and
 * matrix questions have no placeholder, and an empty one stays empty.
 */
export function computeQuestionPlaceholder(values: {
  readonly questionType: QuestionType | null;
  readonly questionPlaceholder: string | null;
}): string | null {
  if (
    values.questionType === 'simple_choice' ||
    values.questionType === 'multiple_choice' ||
    values.questionType === 'matrix' ||
    !values.questionPlaceholder
  ) {
    return null;
  }
  return values.questionPlaceholder;
}

/** `_compute_scale_min_label_placeholder` (survey_question.py:254-256). */
export function computeScaleMinLabelPlaceholder(scaleMin: number): string {
  return `Label for ${scaleMin}`;
}

/** `_compute_scale_max_label_placeholder` (survey_question.py:259-261). */
export function computeScaleMaxLabelPlaceholder(scaleMax: number): string {
  return `Label for ${scaleMax}`;
}

/** `_compute_background_image` (survey_question.py:264-267): sections only. */
export function computeBackgroundImage(values: {
  readonly isPage: boolean;
  readonly backgroundImage: string | null;
}): string | null {
  return values.isPage ? values.backgroundImage : null;
}

export interface QuestionBackgroundUrlValues {
  readonly isPage: boolean;
  readonly id: number;
  /** Truthiness is all Odoo uses (an Image field is binary/base64). */
  readonly backgroundImage: string | null;
  readonly pageId: number | null;
  readonly pageBackgroundImage: string | null;
  readonly surveyAccessToken: string;
  readonly surveyBackgroundImageUrl: string | null;
}

/**
 * `_compute_background_image_url` (survey_question.py:270-289): a section with
 * a background points at its own image endpoint; a question inherits the
 * endpoint of its page when that page has a background; otherwise the survey
 * background URL is used.
 */
export function computeBackgroundImageUrl(values: QuestionBackgroundUrlValues): string | null {
  const sectionId = values.isPage
    ? values.backgroundImage
      ? values.id
      : null
    : values.pageId !== null && values.pageBackgroundImage
      ? values.pageId
      : null;
  if (sectionId !== null) {
    return `/survey/${values.surveyAccessToken}/${sectionId}/get_background_image`;
  }
  return values.surveyBackgroundImageUrl;
}

/**
 * `_compute_question_type` (survey_question.py:292-295): pages have no type;
 * a non-page without one becomes a simple choice.
 */
export function computeQuestionType(values: {
  readonly isPage: boolean;
  readonly questionType: QuestionType | null;
}): QuestionType | null {
  if (values.isPage) {
    return null;
  }
  return values.questionType ?? 'simple_choice';
}

export interface QuestionOrderEntry {
  readonly id: number;
  readonly isPage: boolean;
  readonly pageId: number | null;
  readonly sequence: number;
}

/**
 * `_compute_question_ids` (survey_question.py:298-304): a page holds the
 * survey's questions whose page_id is that page, ordered by the question's
 * index in the survey's ordered question_and_page list; other records hold
 * none.
 */
export function computeQuestionIds(values: {
  readonly isPage: boolean;
  readonly id: number;
  readonly questionAndPageIds: readonly QuestionOrderEntry[];
}): number[] {
  if (!values.isPage) {
    return [];
  }
  return values.questionAndPageIds
    .filter((entry) => !entry.isPage && entry.pageId === values.id)
    .sort(
      (left, right) =>
        values.questionAndPageIds.indexOf(left) - values.questionAndPageIds.indexOf(right),
    )
    .map((entry) => entry.id);
}

/**
 * `_compute_page_id` (survey_question.py:307-319): the last page before the
 * question in the survey's sequence-ordered question_and_page list. Pages
 * have none.
 */
export function computePageId(values: {
  readonly isPage: boolean;
  readonly id: number;
  readonly questionAndPageIds: readonly QuestionOrderEntry[];
}): number | null {
  if (values.isPage) {
    return null;
  }
  const ordered = [...values.questionAndPageIds].sort(
    (left, right) => left.sequence - right.sequence || left.id - right.id,
  );
  let page: number | null = null;
  for (const entry of ordered) {
    if (entry.id === values.id) {
      break;
    }
    if (entry.isPage) {
      page = entry.id;
    }
  }
  return page;
}

/** `_compute_save_as_email` (survey_question.py:322-325). */
export function computeSaveAsEmail(values: {
  readonly questionType: QuestionType | null;
  readonly validationEmail: boolean;
  readonly saveAsEmail: boolean;
}): boolean {
  if (values.questionType !== 'char_box' || !values.validationEmail) {
    return false;
  }
  return values.saveAsEmail;
}

/** `_compute_save_as_nickname` (survey_question.py:328-331). */
export function computeSaveAsNickname(values: {
  readonly questionType: QuestionType | null;
  readonly saveAsNickname: boolean;
}): boolean {
  if (values.questionType !== 'char_box') {
    return false;
  }
  return values.saveAsNickname;
}

/** `_compute_validation_required` (survey_question.py:334-337). */
export function computeValidationRequired(values: {
  readonly questionType: QuestionType | null;
  readonly validationRequired: boolean;
}): boolean {
  if (
    !values.validationRequired ||
    !(
      values.questionType === 'char_box' ||
      values.questionType === 'numerical_box' ||
      values.questionType === 'date' ||
      values.questionType === 'datetime'
    )
  ) {
    return false;
  }
  return values.validationRequired;
}

/**
 * Field defaults of survey.question (survey_question.py:71,83,121,126-127,
 * 148-151).
 */
export const QUESTION_DEFAULTS = Object.freeze({
  sequence: 10,
  randomQuestionsCount: 1,
  matrixSubtype: 'simple',
  scaleMin: 0,
  scaleMax: 10,
  validationLengthMin: 0,
  validationLengthMax: 0,
  validationMinFloatValue: 0,
  validationMaxFloatValue: 0,
});
