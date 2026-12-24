// Lead creation plan of survey_crm:
//   survey_user_input.py:11-28  _mark_done
//   survey_user_input.py:30-46  _create_leads_from_generative_answers
//   survey_survey.py:30-36      action_end_session
// Source: odoo-old/addons/survey_crm/models (pinned 67611077d3ee).
// The DML (creating crm.lead and writing lead_id) is the caller's; this
// module only decides which inputs create a lead and what values they get.

import type { Id, SurveyType } from '@odoo/addon-survey';

import { isLeadGeneratingSurveyType } from './lead-generation';
import { prepareLeadDescription } from './lead-description';
import {
  computeCommonSurveyLeadValues,
  computeUserInputLeadValues,
  type CommonSurveyLeadValues,
  type UserInputLeadValues,
} from './lead-values';
import type { UserInputLineValues, UserInputValues } from './types';

/**
 * `_mark_done`: only a survey, live session or custom survey creates leads on
 * submission (a shared live-session survey included).
 */
export function shouldCreateLeadsOnDone(surveyType: SurveyType | null): boolean {
  return isLeadGeneratingSurveyType(surveyType);
}

/** A line whose suggested answer is lead-generating (suggested_answer_id.generate_lead). */
export function hasGeneratingSuggestedAnswer(lines: readonly UserInputLineValues[]): boolean {
  return lines.some((line) => line.suggestedAnswerGenerateLead);
}

/** `_create_leads_from_generative_answers` filter: any generating suggested answer. */
export function filterUserInputsGeneratingLeads(
  inputs: readonly UserInputValues[],
): UserInputValues[] {
  return inputs.filter((input) => hasGeneratingSuggestedAnswer(input.lines));
}

export interface GroupedUserInputs {
  readonly surveyId: Id;
  readonly userInputs: readonly UserInputValues[];
}

/** `grouped('survey_id')`: first-appearance survey order, input order kept. */
export function groupUserInputsBySurvey(inputs: readonly UserInputValues[]): GroupedUserInputs[] {
  const groups = new Map<Id, UserInputValues[]>();
  for (const input of inputs) {
    const group = groups.get(input.survey.id);
    if (group) {
      group.push(input);
    } else {
      groups.set(input.survey.id, [input]);
    }
  }
  return [...groups.entries()].map(([surveyId, userInputs]) => ({
    surveyId,
    userInputs,
  }));
}

/** `action_end_session`: the inputs submitted since the session started. */
export function filterUserInputsSinceSessionStart<T extends { readonly createDate: string }>(
  inputs: readonly T[],
  sessionStartTime: string,
): T[] {
  const sessionStart = Date.parse(sessionStartTime);
  return inputs.filter((input) => Date.parse(input.createDate) >= sessionStart);
}

export interface SurveyLeadContext {
  readonly surveyId: Id;
  readonly surveyModel: string;
  readonly teamId: Id | null;
  readonly surveyUserId: Id | null;
  readonly surveyUserTeamIds: readonly Id[];
  readonly teamUserId: Id | null;
  readonly surveySourceId: Id | null;
}

export interface PlannedLead {
  readonly userInputId: Id;
  readonly surveyId: Id;
  readonly values: UserInputLeadValues & CommonSurveyLeadValues;
}

/**
 * The create list of `_create_leads_from_generative_answers`: for each
 * generating input, the per-input values merged with its survey's common
 * values (the survey values win a key collision, as Python's `|` does). The
 * caller creates the leads and writes them back on the inputs in order. A
 * missing survey context is a caller error and throws.
 */
export function planLeadCreation(
  inputs: readonly UserInputValues[],
  surveyContexts: readonly SurveyLeadContext[],
): PlannedLead[] {
  const contextBySurvey = new Map(surveyContexts.map((context) => [context.surveyId, context]));
  const plannedLeads: PlannedLead[] = [];

  for (const group of groupUserInputsBySurvey(filterUserInputsGeneratingLeads(inputs))) {
    const context = contextBySurvey.get(group.surveyId);
    if (!context) {
      throw new Error(`No survey lead context for survey ${group.surveyId}`);
    }
    const commonValues = computeCommonSurveyLeadValues(context);
    for (const input of group.userInputs) {
      const userValues = computeUserInputLeadValues({
        partnerName: input.partnerName,
        partnerEmail: input.partnerEmail,
        partnerId: input.partnerId,
        partnerActive: input.partnerActive,
        isSessionAnswer: input.isSessionAnswer,
        prepared: prepareLeadDescription(input.lines),
      });
      plannedLeads.push({
        userInputId: input.id,
        surveyId: group.surveyId,
        values: { ...userValues, ...commonValues },
      });
    }
  }

  return plannedLeads;
}
