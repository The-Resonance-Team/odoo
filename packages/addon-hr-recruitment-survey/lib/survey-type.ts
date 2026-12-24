// Pure ports of the survey.survey survey_type extension.
// Source: odoo-old/addons/hr_recruitment_survey/models/survey_survey.py
// (pinned 67611077d3ee)
//   survey_type field             :9
//   _compute_allowed_survey_types :13-19

import { computeAllowedSurveyTypes } from '@odoo/addon-survey';
import type { SurveyType } from '@odoo/addon-survey';

/** The survey type this addon adds to the selection (:9). */
export type RecruitmentSurveyType = SurveyType | 'recruitment';

/** `selection_add=[('recruitment', 'Recruitment')]` (:9). */
export const RECRUITMENT_SURVEY_TYPE = 'recruitment' as const;

/** The `selection_add` label map (:9). */
export const RECRUITMENT_SURVEY_TYPE_SELECTION = {
  recruitment: 'Recruitment',
} as const satisfies Readonly<Record<string, string>>;

/** `ondelete={'recruitment': 'set default'}` (:9). */
export const RECRUITMENT_SURVEY_TYPE_ONDELETE = {
  recruitment: 'set default',
} as const;

export interface RecruitmentAllowedSurveyTypesValues {
  /** super()._compute_allowed_survey_types(): the user is a survey user. */
  readonly isSurveyUser: boolean;
  /** The user has hr_recruitment.group_hr_recruitment_interviewer. */
  readonly hasRecruitmentInterviewerGroup: boolean;
}

/**
 * `_compute_allowed_survey_types` (:13-19): the base allowed types plus
 * 'recruitment' for recruitment interviewers and survey users. The group
 * checks and the context uid stay in the caller.
 */
export function computeRecruitmentAllowedSurveyTypes(
  values: RecruitmentAllowedSurveyTypesValues,
): RecruitmentSurveyType[] {
  const allowed: RecruitmentSurveyType[] = computeAllowedSurveyTypes(values.isSurveyUser);
  if (values.hasRecruitmentInterviewerGroup || values.isSurveyUser) {
    allowed.push(RECRUITMENT_SURVEY_TYPE);
  }
  return allowed;
}
