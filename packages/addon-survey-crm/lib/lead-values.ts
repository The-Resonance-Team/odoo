// Lead values prepared by `_prepare_common_survey_lead_values`
// (survey_user_input.py:48-66) and `_prepare_user_input_lead_values`
// (:68-94). Source: odoo-old/addons/survey_crm/models (pinned
// 67611077d3ee). The records' ids and the utm source record are caller
// inputs; translations are not ported (the strings are English).

import type { Id } from '@odoo/addon-survey';

import { surveyUtmReference } from './lead-generation';
import type { LeadDescriptionValues } from './lead-description';

export interface CommonSurveyLeadValuesInput {
  /** survey._name. */
  readonly surveyModel: string;
  readonly surveyId: Id;
  /** survey.team_id; null when unset. */
  readonly teamId: Id | null;
  /** survey.user_id, the survey responsible. */
  readonly surveyUserId: Id | null;
  /**
   * The responsible user's crm.team ids (survey.user_id.sudo().crm_team_ids).
   * Odoo tests membership against the whole `self.survey_id` batch, so a
   * multi-input caller passes the batch's union, as the ORM would.
   */
  readonly surveyUserTeamIds: readonly Id[];
  /** survey.team_id.user_id, the team leader. */
  readonly teamUserId: Id | null;
  /** utm.utm_source_survey id; the `_utm_ref` record lookup is the caller's. */
  readonly surveySourceId: Id | null;
}

export interface CommonSurveyLeadValues {
  readonly sourceId: Id | null;
  readonly utmReference: string;
  readonly teamId: Id | null;
  readonly type: 'opportunity';
  readonly userId: Id | null;
}

/**
 * The values shared by every lead of one survey: the survey source, its
 * reference, the assigned team, the opportunity type and the salesperson.
 * The salesperson is the survey responsible when they belong to the assigned
 * team, otherwise the team leader, otherwise nobody.
 */
export function computeCommonSurveyLeadValues(
  input: CommonSurveyLeadValuesInput,
): CommonSurveyLeadValues {
  let salespersonId: Id | null = null;
  if (input.teamId !== null) {
    salespersonId =
      input.surveyUserId !== null && input.surveyUserTeamIds.includes(input.teamId)
        ? input.surveyUserId
        : null;
    if (salespersonId === null) {
      salespersonId = input.teamUserId;
    }
  }

  return {
    sourceId: input.surveySourceId,
    utmReference: surveyUtmReference({ model: input.surveyModel, id: input.surveyId }),
    teamId: input.teamId,
    type: 'opportunity',
    userId: salespersonId,
  };
}

export interface UserInputLeadValuesInput {
  readonly partnerName: string | null;
  readonly partnerEmail: string | null;
  readonly partnerId: Id | null;
  /** partner_id.active, false for the public user's and OdooBot's partner. */
  readonly partnerActive: boolean;
  readonly isSessionAnswer: boolean;
  /** The `prepareLeadDescription` result of this input's lines. */
  readonly prepared: LeadDescriptionValues;
}

export interface UserInputLeadValues {
  readonly contactName: string;
  readonly description: string;
  readonly name: string;
  /** Set when the partner is active; Odoo's absent key is modelled as null. */
  readonly partnerId: Id | null;
  /** Set for a public user with a mail answer; Odoo's absent key is null. */
  readonly emailFrom: string | null;
}

/**
 * The per-input lead values: the participant name (partner name, else mail,
 * else the survey nickname or public mail, else "New"), the "… survey
 * results" title (live session for session answers), the contact name and the
 * partner or email link.
 */
export function computeUserInputLeadValues(input: UserInputLeadValuesInput): UserInputLeadValues {
  const username = input.partnerName || input.partnerEmail || '';
  let participantName = username;
  if (!username) {
    participantName = input.prepared.userNickname || input.prepared.publicUserMail || 'New';
  }
  const categoryName = input.isSessionAnswer ? 'live session' : 'survey';

  return {
    contactName: username || input.prepared.userNickname,
    description: input.prepared.description,
    name: `${participantName} ${categoryName} results`,
    partnerId: input.partnerActive ? input.partnerId : null,
    emailFrom:
      !input.partnerActive && input.prepared.publicUserMail ? input.prepared.publicUserMail : null,
  };
}
