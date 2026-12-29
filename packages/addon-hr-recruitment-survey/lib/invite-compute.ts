// Pure ports of the hr.recruitment.survey.invite computes.
// Source: odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// (pinned 67611077d3ee)
//   _compute_single_survey              :46-52
//   _compute_has_many_applicants       :54-57
//   _compute_hide_url                 :59-62
//   _compute_survey_access_mode       :64-70
//   _compute_survey_start_url         :72-78
//   _compute_survey_users_login_required :80-83
//   _compute_survey_users_can_signup  :85-88
// The ORM recordsets become plain values; the survey record lookups stay in
// the caller.

import { joinUrl } from '@odoo/addon-survey';

/** survey_id is optional in this wizard (:29). */
export const RECRUITMENT_INVITE_DEFAULTS = {
  surveyId: false,
  surveyRequired: false,
} as const;

/** `_compute_single_survey` (:46-52): the only survey id, else null. */
export function computeSingleSurveyId(surveyIds: readonly number[]): number | null {
  return surveyIds.length === 1 ? (surveyIds[0] ?? null) : null;
}

/** `_compute_has_many_applicants` (:54-57). */
export function computeHasManyApplicants(applicantIds: readonly number[]): boolean {
  return applicantIds.length > 1;
}

/** `_compute_hide_url` (:59-62): the URL is shown only for one public survey. */
export function computeHideUrl(input: {
  readonly surveyAccessMode: string;
  readonly surveyIds: readonly number[];
}): boolean {
  return input.surveyAccessMode !== 'public' || input.surveyIds.length > 1;
}

/**
 * `_compute_survey_access_mode` (:64-70): a single survey's access mode,
 * otherwise token.
 */
export function computeInviteSurveyAccessMode(input: {
  readonly singleSurveyId: number | null;
  readonly singleSurveyAccessMode: string;
}): string {
  return input.singleSurveyId === null ? 'token' : input.singleSurveyAccessMode;
}

/**
 * `_compute_survey_start_url` (:72-78): the single survey start URL joined to
 * the base URL, otherwise false.
 */
export function computeSurveyStartUrl(input: {
  readonly singleSurveyId: number | null;
  readonly baseUrl: string;
  readonly startUrl: string;
}): string | null {
  if (input.singleSurveyId === null) {
    return null;
  }
  return joinUrl(input.baseUrl, input.startUrl);
}

/** `_compute_survey_users_login_required` (:80-83): any survey needs login. */
export function computeSurveyUsersLoginRequired(
  surveys: readonly { readonly usersLoginRequired: boolean }[],
): boolean {
  return surveys.some((survey) => survey.usersLoginRequired);
}

/** `_compute_survey_users_can_signup` (:85-88): any survey allows signup. */
export function computeSurveyUsersCanSignup(
  surveys: readonly { readonly usersCanSignup: boolean }[],
): boolean {
  return surveys.some((survey) => survey.usersCanSignup);
}
