// Pure ports of the survey user input mail decisions.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _mark_done                          :237-267
//   action_resend                       :181-194
//   _notify_new_participation_subscribers :699-719
// The message posts, mail sends, searches and writes stay in the caller.
// survey_mail.py and survey_mail_registration.py do not exist in this Odoo 20
// checkout: see docs/diff/survey.md.

export interface ParticipationRow {
  readonly id: number;
  readonly surveyId: number;
  readonly surveyTitle: string;
  readonly partnerDisplayName: string | null;
}

export interface ParticipationInput {
  readonly rows: readonly ParticipationRow[];
  /** survey.mt_survey_user_input_completed, null when missing. */
  readonly subtypeId: number | null;
  readonly isPublicUser: boolean;
  /** base.partner_root id, the author for a public user. */
  readonly rootPartnerId: number;
  /** res.users.partner_id. */
  readonly userPartnerId: number;
  /**
   * The surveys with at least one follower of the subtype, from
   * mail.followers._get_recipient_data(survey_id, 'notification', subtype_id).
   */
  readonly followedSurveyIds: readonly number[];
}

export interface ParticipationMessage {
  readonly userInputId: number;
  readonly authorId: number;
  readonly body: string;
  readonly subtypeXmlid: 'survey.mt_survey_user_input_completed';
}

/**
 * _notify_new_participation_subscribers (:699-719): one message per completed
 * input whose survey has followers, authored by the root partner for a public
 * user and by the user's partner otherwise.
 */
export function planParticipationMessages(input: ParticipationInput): ParticipationMessage[] {
  if (input.rows.length === 0 || input.subtypeId === null) {
    return [];
  }
  const followed = new Set(input.followedSurveyIds);
  const authorId = input.isPublicUser ? input.rootPartnerId : input.userPartnerId;
  return input.rows
    .filter((row) => followed.has(row.surveyId))
    .map((row) => ({
      userInputId: row.id,
      authorId,
      body: row.partnerDisplayName
        ? `${row.partnerDisplayName} just participated in "${row.surveyTitle}".`
        : `Someone just participated in "${row.surveyTitle}".`,
      subtypeXmlid: 'survey.mt_survey_user_input_completed' as const,
    }));
}

export interface ResendInput {
  readonly answers: readonly {
    readonly partnerId: number | null;
    readonly email: string | null;
  }[];
}

export interface ResendPlan {
  readonly existingMode: 'resend';
  readonly partnerIds: readonly number[];
  /** Comma-joined emails of the answers without a partner. */
  readonly emails: string;
}

/**
 * action_resend (:181-194): the wizard context values, the partner set and
 * the emails of the answers without one.
 */
export function planResend(input: ResendInput): ResendPlan {
  const partnerIds: number[] = [];
  const emails: string[] = [];
  for (const answer of input.answers) {
    if (answer.partnerId !== null) {
      if (!partnerIds.includes(answer.partnerId)) {
        partnerIds.push(answer.partnerId);
      }
    } else if (answer.email) {
      emails.push(answer.email);
    }
  }
  return { existingMode: 'resend', partnerIds, emails: emails.join(',') };
}

export interface MarkDoneRow {
  readonly id: number;
  /** survey_id.certification. */
  readonly certification: boolean;
  readonly scoringSuccess: boolean;
  readonly certificationMailTemplateId: number | null;
  readonly testEntry: boolean;
  readonly certificationGiveBadge: boolean;
  readonly certificationBadgeId: number | null;
  /** _get_inactive_conditional_questions ids. */
  readonly inactiveConditionalQuestionIds: readonly number[];
}

export interface MarkDoneRowPlan {
  readonly id: number;
  readonly sendCertificationMail: boolean;
  readonly badgeId: number | null;
  readonly removePredefinedQuestionIds: readonly number[];
}

export interface MarkDonePlan {
  readonly rows: readonly MarkDoneRowPlan[];
  /** Badges to search challenges for, in input order. */
  readonly badgeIds: readonly number[];
}

/**
 * _mark_done (:237-267): the certification mail and badge per successful
 * certification answer (never a test entry for the mail), and the inactive
 * conditional questions removed from the predefined ones.
 */
export function planMarkDone(rows: readonly MarkDoneRow[]): MarkDonePlan {
  const badgeIds: number[] = [];
  const rowPlans = rows.map((row) => {
    const certificationSuccess = row.certification && row.scoringSuccess;
    const sendCertificationMail =
      certificationSuccess && row.certificationMailTemplateId !== null && !row.testEntry;
    const badgeId =
      certificationSuccess && row.certificationGiveBadge ? row.certificationBadgeId : null;
    if (badgeId !== null) {
      badgeIds.push(badgeId);
    }
    return {
      id: row.id,
      sendCertificationMail,
      badgeId,
      removePredefinedQuestionIds: row.inactiveConditionalQuestionIds,
    };
  });
  return { rows: rowPlans, badgeIds };
}
