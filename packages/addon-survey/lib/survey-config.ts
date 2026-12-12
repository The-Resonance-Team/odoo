// Pure ports of survey.survey certification, scoring and session computes.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _compute_certification            :364-367
//   _compute_certification_give_badge :370-375
//   _compute_scoring_type            :378-383
//   _compute_session_available      :386-388
//   _compute_allowed_survey_types   :391-401
//   _onchange_survey_type           :404-426

import type {
  AccessMode,
  ProgressionMode,
  QuestionsLayout,
  QuestionsSelection,
  ScoringType,
  SurveyType,
} from './types';

export function computeCertification(values: {
  readonly certification: boolean;
  readonly scoringType: ScoringType | null;
}): boolean {
  return values.certification && values.scoringType !== 'no_scoring';
}

/** `_compute_certification_give_badge` (survey_survey.py:370-375). */
export function computeCertificationGiveBadge(values: {
  readonly certificationGiveBadge: boolean;
  readonly usersLoginRequired: boolean;
  readonly certification: boolean;
}): boolean {
  return values.certificationGiveBadge && values.usersLoginRequired && values.certification;
}

/**
 * `_compute_scoring_type` (survey_survey.py:378-383): a certification needs a
 * scoring type, and an unset one means no scoring.
 */
export function computeScoringType(values: {
  readonly certification: boolean;
  readonly scoringType: ScoringType | null;
}): ScoringType {
  if (
    values.certification &&
    (values.scoringType === null || values.scoringType === 'no_scoring')
  ) {
    return 'scoring_without_answers';
  }
  if (!values.scoringType) {
    return 'no_scoring';
  }
  return values.scoringType;
}

/** `_compute_session_available` (survey_survey.py:386-388). */
export function computeSessionAvailable(values: {
  readonly surveyType: SurveyType;
  readonly certification: boolean;
}): boolean {
  return (
    (values.surveyType === 'live_session' || values.surveyType === 'custom') &&
    !values.certification
  );
}

/** `_compute_allowed_survey_types` (survey_survey.py:391-401). */
export function computeAllowedSurveyTypes(isSurveyUser: boolean): SurveyType[] {
  return isSurveyUser ? ['survey', 'live_session', 'assessment', 'custom'] : [];
}

export interface SurveyTypeOnchangeValues {
  readonly certification?: boolean;
  readonly isTimeLimited?: boolean;
  readonly scoringType?: ScoringType;
  readonly accessMode?: AccessMode;
  readonly isAttemptsLimited?: boolean;
  readonly progressionMode?: ProgressionMode;
  readonly questionsLayout?: QuestionsLayout;
  readonly questionsSelection?: QuestionsSelection;
  readonly usersCanGoBack?: boolean;
}

/**
 * `_onchange_survey_type` (survey_survey.py:404-426): the values the onchange
 * writes for each survey type.
 */
export function onchangeSurveyType(surveyType: SurveyType): SurveyTypeOnchangeValues {
  switch (surveyType) {
    case 'survey':
      return { certification: false, isTimeLimited: false, scoringType: 'no_scoring' };
    case 'live_session':
      return {
        accessMode: 'public',
        isAttemptsLimited: false,
        isTimeLimited: false,
        progressionMode: 'percent',
        questionsLayout: 'page_per_question',
        questionsSelection: 'all',
        scoringType: 'scoring_with_answers',
        usersCanGoBack: false,
      };
    case 'assessment':
      return { accessMode: 'token', scoringType: 'scoring_with_answers' };
    default:
      return {};
  }
}

/**
 * `_check_scoring_after_page_availability` (survey_survey.py:449-455):
 * going back is incompatible with after-page scoring. Returns the
 * ValidationError message, or null.
 */

export interface RestrictUserIdsValues {
  readonly restrictUserIds: readonly number[];
  readonly userId: number | null;
  /** Whether the responsible user is a survey manager. */
  readonly isSurveyManager: boolean;
}

/**
 * `_onchange_restrict_user_ids` (survey_survey.py:436-446): the responsible
 * user is added to the restricted users unless already there or a manager.
 */
export function onchangeRestrictUserIds(values: RestrictUserIdsValues): number[] {
  if (
    values.restrictUserIds.length > 0 &&
    values.userId !== null &&
    !values.restrictUserIds.includes(values.userId) &&
    !values.isSurveyManager
  ) {
    return [...values.restrictUserIds, values.userId];
  }
  return [...values.restrictUserIds];
}
