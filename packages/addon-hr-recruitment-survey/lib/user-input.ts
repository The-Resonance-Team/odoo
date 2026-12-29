// Pure ports of the survey.user_input recruitment hooks and the survey
// controller retry values.
// Source: odoo-old/addons/hr_recruitment_survey/models/survey_user_input.py
// and controllers/main.py (pinned 67611077d3ee)
//   survey_user_input._mark_done              :11-17
//   ApplicantSurvey._prepare_retry_additional_values :7-12
// The message_post and the super _mark_done stay in the caller.

export interface MarkDoneAnswer {
  readonly applicantId: number | null;
  readonly partnerName: string;
}

export interface MarkDoneNotification {
  readonly applicantId: number;
  readonly body: string;
}

/** `_mark_done` (:12-15): the chatter message for a finished applicant answer. */
export function buildApplicantDoneMessage(partnerName: string): string {
  return `The applicant "${partnerName}" has finished the survey.`;
}

/**
 * `_mark_done` (:11-17): only answers linked to an applicant post a message,
 * attributed to the OdooBot partner by the caller.
 */
export function planMarkDoneNotifications(
  answers: readonly MarkDoneAnswer[],
): MarkDoneNotification[] {
  return answers
    .filter(
      (answer): answer is MarkDoneAnswer & { readonly applicantId: number } =>
        answer.applicantId !== null,
    )
    .map((answer) => ({
      applicantId: answer.applicantId,
      body: buildApplicantDoneMessage(answer.partnerName),
    }));
}

/**
 * `_prepare_retry_additional_values` (:7-12): the retry keeps the survey
 * controller values and adds the applicant when the answer has one.
 */
export function prepareRetryAdditionalValues(
  baseValues: Readonly<Record<string, unknown>>,
  applicantId: number | null,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...baseValues };
  if (applicantId !== null) {
    result.applicant_id = applicantId;
  }
  return result;
}
