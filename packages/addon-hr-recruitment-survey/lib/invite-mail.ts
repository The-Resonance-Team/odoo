// Pure ports of the hr.recruitment.survey.invite answers, subject and mail.
// Source: odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// (pinned 67611077d3ee)
//   _prepare_answers :150-170
//   action_invite    :172-187
//   _compute_subject :189-198
//   _send_mail       :200-208
// The creates, writes, message_post and mail.send stay in the caller.

export interface ApplicantAnswerSource {
  readonly applicantId: number;
  readonly partnerId: number | null;
  readonly surveyId: number | null;
}

export interface ApplicantAnswerCreate {
  readonly applicantId: number;
  readonly surveyId: number | null;
  readonly partnerId: number | null;
  readonly checkAttempts: false;
  readonly values: Readonly<Record<string, unknown>>;
}

/**
 * `_prepare_answers` (:150-170): unlike the survey invite, a new answer is
 * always created for every applicant, with its partner, attempts not checked,
 * and the applicant id set afterwards. The creates and writes stay in the
 * caller.
 */
export function planPrepareApplicantAnswers(input: {
  readonly applicants: readonly ApplicantAnswerSource[];
  readonly answerValues: Readonly<Record<string, unknown>>;
}): ApplicantAnswerCreate[] {
  return input.applicants.map((applicant) => ({
    applicantId: applicant.applicantId,
    surveyId: applicant.surveyId,
    partnerId: applicant.partnerId,
    checkAttempts: false,
    values: { ...input.answerValues, applicant_id: applicant.applicantId },
  }));
}

/**
 * `action_invite` (:175-183): the chatter message per applicant. The survey
 * and partner HTML links are rendered by the caller (_get_html_link), and so
 * is the surrounding paragraph markup.
 */
export function buildApplicantInviteMessage(input: {
  readonly surveyLink: string;
  readonly partnerLink: string;
}): string {
  return `The survey ${input.surveyLink} has been sent to ${input.partnerLink}`;
}

/**
 * `_compute_subject` (:189-198): an existing subject is kept; otherwise the
 * single survey is named and several surveys get a generic subject.
 */
export function computeRecruitmentInviteSubject(input: {
  readonly subject: string | null;
  readonly surveyIds: readonly number[];
  readonly singleSurveyDisplayName: string;
}): string {
  if (input.subject) {
    return input.subject;
  }
  if (input.surveyIds.length === 1) {
    return `Interview Invitation: ${input.singleSurveyDisplayName}`;
  }
  return 'Interview Invitation';
}

export interface ApplicantMailPlan {
  /** answer.applicant_id is set: post the sanitized mail body to the applicant. */
  readonly postToApplicant: boolean;
  /** No scheduled date or one in the past: send the mail now. */
  readonly sendNow: boolean;
}

/** `_send_mail` (:200-208): post to the applicant and send unless scheduled later. */
export function planApplicantMailSend(input: {
  readonly applicantId: number | null;
  readonly scheduledDate: Date | null;
  readonly now: Date;
}): ApplicantMailPlan {
  const postToApplicant = input.applicantId !== null;
  const due = input.scheduledDate === null || input.scheduledDate.getTime() < input.now.getTime();
  return { postToApplicant, sendNow: postToApplicant && due };
}
