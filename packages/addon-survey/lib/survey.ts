// Pure ports of survey.survey computes, defaults, onchanges and checks.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _get_default_access_token        :29-30
//   default_get                      :33-40
//   _compute_background_image_url    :214-217
//   _compute_scoring_max_obtainable  :224-230
//   _compute_users_can_signup        :232-235
//   _compute_survey_statistic        :238-262
//   _compute_answer_duration_avg     :265-282
//   _compute_page_and_question_ids   :285-289
//   _compute_is_attempts_limited     :292-297
//   _compute_session_show_leaderboard:353-356
//   _compute_has_conditional_questions:359-361
//   _compute_certification           :364-367
//   _compute_certification_give_badge:370-375
//   _compute_scoring_type            :378-383
//   _compute_session_available      :386-388
//   _compute_allowed_survey_types   :391-401
//   _onchange_survey_type           :404-426
//   _check_scoring_after_page_availability :449-455
//   _has_attempts_left              :674-680
//   _get_number_of_attempts_lefts   :682-704
//   check_validity                  :1037-1055
//   get_start_url                   :1190-1191
//   get_start_short_url             :1193-1195
//   get_print_url                   :1197-1203
//   _prepare_statistics             :1205-1239
//   _prepare_challenge_category     :1241-1242
// The ORM and recordsets stay in the caller; a recordset is one value here.

import type { AccessMode, ScoringType } from './types';

/** `_get_default_access_token` (survey_survey.py:29-30): a fresh uuid. */
export function defaultAccessToken(generateUuid: () => string): string {
  return generateUuid();
}

export interface SurveyDefaultGetInput {
  readonly fields: readonly string[];
  readonly currentTitle: string | null;
  readonly contextDefaultName: string | null;
}

/**
 * `default_get` (survey_survey.py:33-40): the text typed in a many2one widget
 * ("Create and Edit...") becomes the title when it is empty.
 */
export function defaultSurveyGet(input: SurveyDefaultGetInput): { readonly title?: string } {
  if (input.fields.includes('title') && !input.currentTitle && input.contextDefaultName) {
    return { title: input.contextDefaultName };
  }
  return {};
}

/** `_compute_background_image_url` (survey_survey.py:214-217). */
export function computeSurveyBackgroundImageUrl(values: {
  readonly backgroundImage: string | null;
  readonly accessToken: string | null;
}): string | null {
  if (values.backgroundImage && values.accessToken) {
    return `/survey/${values.accessToken}/get_background_image`;
  }
  return null;
}

export interface ScoringQuestionValues {
  readonly answerScore: number;
  readonly suggestedAnswerScores: readonly number[];
}

/**
 * `_compute_scoring_max_obtainable` (survey_survey.py:224-230): the question's
 * own score, or the sum of its positive suggested-answer scores.
 */
export function computeScoringMaxObtainable(questions: readonly ScoringQuestionValues[]): number {
  return questions.reduce(
    (total, question) =>
      total +
      (question.answerScore ||
        question.suggestedAnswerScores
          .filter((score) => score > 0)
          .reduce((sum, score) => sum + score, 0)),
    0,
  );
}

/** `_compute_users_can_signup` (survey_survey.py:232-235). */
export function computeUsersCanSignup(signupInvitationScope: string): boolean {
  return signupInvitationScope === 'b2c';
}

export interface SurveyStatisticRow {
  readonly surveyId: number;
  readonly state: string;
  readonly scoringPercentage: number;
  readonly scoringSuccess: boolean;
  readonly count: number;
}

export interface SurveyStatistics {
  readonly surveyId: number;
  readonly answerCount: number;
  readonly answerDoneCount: number;
  readonly successCount: number;
  readonly answerScoreAvg: number;
  readonly successRatio: number;
}

/**
 * `_compute_survey_statistic` (survey_survey.py:238-262): fold read_group
 * rows per survey; averages divide by the answer count or 1.
 */
export function computeSurveyStatistic(
  surveyIds: readonly number[],
  rows: readonly SurveyStatisticRow[],
): SurveyStatistics[] {
  const statistics = surveyIds.map((surveyId) => ({
    surveyId,
    answerCount: 0,
    answerDoneCount: 0,
    successCount: 0,
    answerScoreAvgTotal: 0,
  }));
  const byId = new Map(statistics.map((entry) => [entry.surveyId, entry]));
  for (const row of rows) {
    const entry = byId.get(row.surveyId);
    if (!entry) {
      continue;
    }
    entry.answerCount += row.count;
    entry.answerScoreAvgTotal += row.scoringPercentage;
    if (row.state === 'done') {
      entry.answerDoneCount += row.count;
    }
    if (row.scoringSuccess) {
      entry.successCount += row.count;
    }
  }
  return statistics.map((entry) => ({
    surveyId: entry.surveyId,
    answerCount: entry.answerCount,
    answerDoneCount: entry.answerDoneCount,
    successCount: entry.successCount,
    answerScoreAvg: entry.answerScoreAvgTotal / (entry.answerCount || 1),
    successRatio: (entry.successCount / (entry.answerCount || 1)) * 100,
  }));
}

/**
 * `_compute_answer_duration_avg` (survey_survey.py:265-282): the SQL average
 * of done answers' seconds becomes hours, zero when there is none.
 */
export function computeAnswerDurationAvg(averageSeconds: number | null): number {
  return (averageSeconds ?? 0) / 3600;
}

export interface PageAndQuestionIds {
  readonly pageIds: number[];
  readonly questionIds: number[];
  readonly questionCount: number;
}

/** `_compute_page_and_question_ids` (survey_survey.py:285-289). */
export function computePageAndQuestionIds(
  questionAndPageIds: readonly { readonly id: number; readonly isPage: boolean }[],
): PageAndQuestionIds {
  const pageIds = questionAndPageIds.filter((entry) => entry.isPage).map((entry) => entry.id);
  const questionIds = questionAndPageIds.filter((entry) => !entry.isPage).map((entry) => entry.id);
  return { pageIds, questionIds, questionCount: questionIds.length };
}

export interface IsAttemptsLimitedValues {
  readonly isAttemptsLimited: boolean;
  readonly accessMode: AccessMode | string;
  readonly usersLoginRequired: boolean;
  readonly hasTriggeringQuestions: boolean;
}

/**
 * `_compute_is_attempts_limited` (survey_survey.py:292-297): attempts are not
 * limited for public surveys without login, nor when a question is
 * conditional (a participant may not see every question).
 */
export function computeIsAttemptsLimited(values: IsAttemptsLimitedValues): boolean {
  if (
    !values.isAttemptsLimited ||
    (values.accessMode === 'public' && !values.usersLoginRequired) ||
    values.hasTriggeringQuestions
  ) {
    return false;
  }
  return values.isAttemptsLimited;
}

/**
 * `_compute_session_show_leaderboard` (survey_survey.py:353-356): an unset
 * scoring type is not 'no_scoring' in Odoo's comparison, so only that exact
 * value disables the leaderboard.
 */
export function computeSessionShowLeaderboard(values: {
  readonly scoringType: ScoringType | null;
  readonly saveAsNickname: readonly boolean[];
}): boolean {
  return values.scoringType !== 'no_scoring' && values.saveAsNickname.some(Boolean);
}

/** `_compute_has_conditional_questions` (survey_survey.py:359-361). */
export function computeHasConditionalQuestions(
  triggeringAnswerIds: readonly (readonly number[])[],
): boolean {
  return triggeringAnswerIds.some((ids) => ids.length > 0);
}

/**
 * Field defaults of survey.survey (survey_survey.py:48,58,68,83,87,91,99,
 * 118,123,125). The access token is generated by defaultAccessToken.
 */
export const SURVEY_DEFAULTS = Object.freeze({
  surveyType: 'custom',
  color: 0,
  active: true,
  questionsLayout: 'page_per_question',
  questionsSelection: 'all',
  progressionMode: 'percent',
  accessMode: 'public',
  scoringSuccessMin: 80,
  attemptsLimit: 1,
  timeLimit: 10,
});
