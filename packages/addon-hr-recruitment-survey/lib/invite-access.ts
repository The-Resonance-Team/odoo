// Pure ports of the hr.recruitment.survey.invite recipient and access logic.
// Source: odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// (pinned 67611077d3ee)
//   _partners_access                    :90-118
//   _check_partners_access             :120-122
//   _onchange_partner_ids              :124-126
//   _onchange_emails                   :128-148
//   _compute_accessible_by_current_user :210-217
//   _compute_all_surveys_are_recruitment :219-225
//   _compute_accessible_by_interviewer_user :227-237
//   _search_accessible_by_current_user :239-257
//   _search_all_surveys_are_recruitment :259-273
//   _search_accessible_by_interviewer_user :275-301
// The searches, UserErrors and onchange writes stay in the caller.

import { emailSplitAndFormat, splitEmailList } from '@odoo/addon-survey/email';

export interface ApplicantAccessRow {
  readonly partnerId: number | null;
  readonly surveyUsersLoginRequired: boolean;
  readonly surveyUsersCanSignup: boolean;
}

export interface PartnerUsers {
  readonly id: number;
  readonly name: string;
  readonly userIds: readonly number[];
}

/**
 * `_partners_access` (:90-118), used by the partner_ids constraint and
 * onchange: a survey that requires login and forbids signup cannot be sent to
 * partners without a user account. Returns the error message, or null.
 */
export function planPartnersAccessCheck(input: {
  readonly applicants: readonly ApplicantAccessRow[];
  readonly partners: readonly PartnerUsers[];
}): string | null {
  const loginOnlyPartnerIds = new Set<number>();
  for (const applicant of input.applicants) {
    if (
      applicant.partnerId !== null &&
      applicant.surveyUsersLoginRequired &&
      !applicant.surveyUsersCanSignup
    ) {
      loginOnlyPartnerIds.add(applicant.partnerId);
    }
  }
  const unlinkedPartners = input.partners.filter(
    (partner) => loginOnlyPartnerIds.has(partner.id) && partner.userIds.length === 0,
  );
  if (unlinkedPartners.length === 0) {
    return null;
  }
  return `The following recipients have no user account: ${unlinkedPartners
    .map((partner) => partner.name)
    .join(
      ', ',
    )}. You should create user accounts for them or allow external signup in configuration.`;
}

export interface RecruitmentEmailsOnchangeInput {
  /** single_survey_id's login and signup flags, null when no single survey. */
  readonly singleSurvey: {
    readonly usersLoginRequired: boolean;
    readonly usersCanSignup: boolean;
  } | null;
  readonly emailsText: string | null;
}

export interface EmailsOnchangePlan {
  /** The emails field value after the onchange, null on error. */
  readonly emails: string | null;
  readonly error: string | null;
}

/**
 * `_onchange_emails` (:128-148): with one survey, a login-only survey refuses
 * external emails; the text is split on [;,\n\r]+, de-duplicated, formatted and
 * newline-joined. Invalid entries are reported one per line.
 */
export function planRecruitmentEmailsOnchange(
  input: RecruitmentEmailsOnchangeInput,
): EmailsOnchangePlan {
  if (!input.singleSurvey || !input.emailsText) {
    return { emails: input.emailsText, error: null };
  }
  if (input.singleSurvey.usersLoginRequired && !input.singleSurvey.usersCanSignup) {
    return {
      emails: null,
      error:
        'This survey does not allow external people to participate. You should create user accounts or update survey access mode accordingly.',
    };
  }
  const valid: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const email of splitEmailList(input.emailsText)) {
    if (seen.has(email)) {
      continue;
    }
    seen.add(email);
    const formatted = emailSplitAndFormat(email);
    if (formatted.length === 0) {
      errors.push(email);
    } else {
      valid.push(...formatted);
    }
  }
  if (errors.length > 0) {
    return {
      emails: null,
      error: `The following emails you just entered are invalid:\n${errors.join('\n')}`,
    };
  }
  return { emails: valid.join('\n'), error: null };
}

/** `_compute_accessible_by_current_user` (:210-217): every survey is unrestricted or restricted to the user. */
export function computeAccessibleByCurrentUser(
  surveys: readonly { readonly restrictUserIds: readonly number[] }[],
  userId: number,
): boolean {
  return surveys.every(
    (survey) => survey.restrictUserIds.length === 0 || survey.restrictUserIds.includes(userId),
  );
}

/** `_compute_all_surveys_are_recruitment` (:219-225): Python all(), true when empty. */
export function computeAllSurveysAreRecruitment(surveyTypes: readonly string[]): boolean {
  return surveyTypes.every((surveyType) => surveyType === 'recruitment');
}

export interface SurveyJobInterviewers {
  readonly interviewerIds: readonly number[];
  readonly applicationInterviewerIds: readonly number[];
}

/**
 * `_compute_accessible_by_interviewer_user` (:227-237): every survey has a job
 * where the user is an interviewer of the job or of one of its applications.
 */
export function computeAccessibleByInterviewerUser(
  surveys: readonly { readonly jobs: readonly SurveyJobInterviewers[] }[],
  userId: number,
): boolean {
  return surveys.every((survey) =>
    survey.jobs.some(
      (job) =>
        job.interviewerIds.includes(userId) || job.applicationInterviewerIds.includes(userId),
    ),
  );
}

export interface InviteSurveyRef {
  readonly id: number;
  readonly surveyIds: readonly number[];
}

/**
 * The `_search` subquery shared by the three search methods: invites with
 * surveys where at least one survey id is not in the allowed set.
 */
export function computeInviteIdsWithSurveyOutside(input: {
  readonly invites: readonly InviteSurveyRef[];
  readonly allowedSurveyIds: readonly number[];
}): number[] {
  const allowed = new Set(input.allowedSurveyIds);
  return input.invites
    .filter(
      (invite) => invite.surveyIds.length > 0 && invite.surveyIds.some((id) => !allowed.has(id)),
    )
    .map((invite) => invite.id);
}

export type InviteSearchDomain = readonly [string, string, readonly number[]];

/**
 * The `_search` return (:254-257, :270-273, :298-301): an 'in' operator is
 * required (otherwise NotImplemented), then the matching invites are excluded
 * for a true value and included for a false one.
 */
export function buildInviteSearchDomain(input: {
  readonly operator: string;
  readonly matchingIds: readonly number[];
  readonly value: boolean;
}): InviteSearchDomain[] | null {
  if (input.operator !== 'in') {
    return null;
  }
  return [['id', input.value ? 'not in' : 'in', [...input.matchingIds]]];
}

/** The survey domain of _search_accessible_by_current_user (:249-252). */
export function computeAccessibleSurveyIdsByCurrentUser(
  surveys: readonly { readonly id: number; readonly restrictUserIds: readonly number[] }[],
  userId: number,
): number[] {
  return surveys
    .filter(
      (survey) => survey.restrictUserIds.length === 0 || survey.restrictUserIds.includes(userId),
    )
    .map((survey) => survey.id);
}

/** The survey domain of _search_all_surveys_are_recruitment (:265-267). */
export function computeRecruitmentSurveyIds(
  surveys: readonly { readonly id: number; readonly surveyType: string }[],
): number[] {
  return surveys.filter((survey) => survey.surveyType === 'recruitment').map((survey) => survey.id);
}

/**
 * The three chained searches of _search_accessible_by_interviewer_user
 * (:282-296): the applications where the user interviews, the jobs where the
 * user interviews or whose application does, and their surveys.
 */
export function computeAccessibleSurveyIdsByInterviewer(input: {
  readonly userId: number;
  readonly applications: readonly {
    readonly id: number;
    readonly interviewerIds: readonly number[];
  }[];
  readonly jobs: readonly {
    readonly id: number;
    readonly interviewerIds: readonly number[];
    readonly applicationIds: readonly number[];
  }[];
  readonly surveys: readonly { readonly id: number; readonly jobIds: readonly number[] }[];
}): number[] {
  const accessibleApplicationIds = new Set(
    input.applications
      .filter((application) => application.interviewerIds.includes(input.userId))
      .map((application) => application.id),
  );
  const accessibleJobIds = new Set(
    input.jobs
      .filter(
        (job) =>
          job.interviewerIds.includes(input.userId) ||
          job.applicationIds.some((id) => accessibleApplicationIds.has(id)),
      )
      .map((job) => job.id),
  );
  return input.surveys
    .filter((survey) => survey.jobIds.some((id) => accessibleJobIds.has(id)))
    .map((survey) => survey.id);
}
