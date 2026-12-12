// Pure ports of survey.survey checks, attempts, URLs and result statistics.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _check_scoring_after_page_availability :449-455
//   _has_attempts_left              :674-680
//   _get_number_of_attempts_lefts   :682-704
//   check_validity                  :1037-1055
//   get_start_url                   :1190-1191
//   get_start_short_url             :1193-1195
//   get_print_url                   :1197-1203
//   _prepare_statistics             :1205-1239
//   _prepare_challenge_category     :1241-1242

import { roundHalfEven } from './text';
import type { AccessMode, QuestionsLayout, ScoringType } from './types';

/**
 * `_check_scoring_after_page_availability` (survey_survey.py:449-455):
 * going back is incompatible with after-page scoring. Returns the
 * ValidationError message, or null.
 */
export function checkScoringAfterPageAvailability(values: {
  readonly scoringType: ScoringType | null;
  readonly usersCanGoBack: boolean;
  readonly titles: readonly string[];
}): string | null {
  if (values.scoringType === 'scoring_with_answers_after_page' && values.usersCanGoBack) {
    return `Combining roaming and "Scoring with answers after each page" is not possible; please update the following surveys:\n- ${values.titles.join('\n- ')}`;
  }
  return null;
}

/**
 * `_has_attempts_left` (survey_survey.py:674-680): the attempts pool is only
 * enforced outside public surveys without login.
 */
export function hasAttemptsLeft(values: {
  readonly accessMode: AccessMode | string;
  readonly usersLoginRequired: boolean;
  readonly isAttemptsLimited: boolean;
  readonly attemptsLeft: number;
}): boolean {
  if ((values.accessMode !== 'public' || values.usersLoginRequired) && values.isAttemptsLimited) {
    return values.attemptsLeft > 0;
  }
  return true;
}

/**
 * `_get_number_of_attempts_lefts` (survey_survey.py:682-704): the limit minus
 * the done, non-test answers matching the partner or email (and invite token).
 */
export function getNumberOfAttemptsLeft(values: {
  readonly attemptsLimit: number;
  readonly doneCount: number;
}): number {
  return values.attemptsLimit - values.doneCount;
}

export interface SurveyValidityValues {
  readonly questionCount: number;
  readonly scoringType: ScoringType | null;
  readonly scoringMaxObtainable: number;
  readonly questionsLayout: QuestionsLayout;
  readonly pageIds: readonly number[];
  /** Questions per page, in page order. */
  readonly pageQuestionIds: readonly (readonly number[])[];
  readonly active: boolean;
}

/**
 * `check_validity` (survey_survey.py:1037-1055): a survey needs questions, a
 * scored survey needs points, a "one page per section" survey needs non-empty
 * sections, and a closed survey cannot be sent. Returns the first UserError
 * message, or null.
 */
export function checkValidity(values: SurveyValidityValues): string | null {
  if (values.questionCount === 0) {
    return 'You cannot send an invitation for a survey that has no questions.';
  }
  if (values.scoringType !== 'no_scoring' && values.scoringMaxObtainable <= 0) {
    return 'A scored survey needs at least one question that gives points.\nPlease check answers and their scores.';
  }
  if (values.questionsLayout === 'page_per_section') {
    if (values.pageIds.length === 0) {
      return 'You cannot send an invitation for a "One page per section" survey if the survey has no sections.';
    }
    if (!values.pageQuestionIds.some((questionIds) => questionIds.length > 0)) {
      return 'You cannot send an invitation for a "One page per section" survey if the survey only contains empty sections.';
    }
  }
  if (!values.active) {
    return 'You cannot send invitations for closed surveys.';
  }
  return null;
}

/** `get_start_url` (survey_survey.py:1190-1191). */
export function getStartUrl(accessToken: string): string {
  return `/survey/start/${accessToken}`;
}

/** `get_start_short_url` (survey_survey.py:1193-1195): the first 6 characters. */
export function getStartShortUrl(accessToken: string): string {
  return `/s/${accessToken.slice(0, 6)}`;
}

/** `get_print_url` (survey_survey.py:1197-1203): the read check stays in the caller. */
export function getPrintUrl(accessToken: string): string {
  return `/survey/print/${accessToken}`;
}

export interface SurveyStatisticsGroup {
  readonly scoringSuccess: boolean;
  readonly count: number;
}

export interface SurveyStatisticsSummary {
  readonly globalSuccessRate: number;
  readonly countAll: number;
  readonly countFinished: number;
  readonly countFailed: number;
  readonly countPassed: number;
}

/**
 * `_prepare_statistics` (survey_survey.py:1205-1239): success rate rounded to
 * one decimal, zero when there are no answers. Odoo uses Python round (half to
 * even); the port approximates it (docs/diff/survey-core.md).
 */
export function prepareSurveyStatistics(
  groups: readonly SurveyStatisticsGroup[],
  completedCount: number,
): SurveyStatisticsSummary {
  let successCount = 0;
  let failedCount = 0;
  for (const group of groups) {
    if (group.scoringSuccess) {
      successCount += group.count;
    } else {
      failedCount += group.count;
    }
  }
  const total = successCount + failedCount;
  return {
    globalSuccessRate: total > 0 ? roundHalfEven((successCount / total) * 100, 1) : 0,
    countAll: total,
    countFinished: completedCount,
    countFailed: failedCount,
    countPassed: total - failedCount,
  };
}

/**
 * `_prepare_challenge_category` (survey_survey.py:1241-1242): the challenge
 * category of a certification.
 */
export function prepareChallengeCategory(): string {
  return 'certification';
}

/**
 * `_get_supported_lang_codes` (survey_survey.py:1325-1327): the survey
 * languages, or every installed language when none is selected.
 */
export function getSupportedLangCodes(values: {
  readonly langCodes: readonly string[];
  readonly installedLangCodes: readonly string[];
}): string[] {
  return values.langCodes.length > 0 ? [...values.langCodes] : [...values.installedLangCodes];
}
