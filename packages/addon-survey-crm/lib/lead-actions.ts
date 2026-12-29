// `action_survey_see_leads` (survey_survey.py:38-51): the pure part is the
// action context merge and the lead domain. Source:
// odoo-old/addons/survey_crm/models (pinned 67611077d3ee). The xmlid action
// lookup, the literal_eval of its context string and the action record are
// the caller's.

import type { Domain } from '@odoo/addon-survey';

import { surveyUtmReference, type SurveyReference } from './lead-generation';

/** The domain selecting the leads created by these surveys. */
export function computeSurveyLeadsDomain(surveys: readonly SurveyReference[]): Domain {
  return [['utm_reference', 'in', surveys.map(surveyUtmReference)]];
}

/**
 * `dict(literal_eval(action.context), create=False)`: the parsed action
 * context with `create` forced to false (the keyword wins over a parsed key).
 */
export function computeSurveyLeadsActionContext(
  context: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...context, create: false };
}

export interface SurveyLeadsActionValues {
  readonly context: Record<string, unknown>;
  readonly domain: Domain;
}

/** Both pure values `action_survey_see_leads` writes on the action. */
export function computeSurveyLeadsAction(
  surveys: readonly SurveyReference[],
  context: Readonly<Record<string, unknown>>,
): SurveyLeadsActionValues {
  return {
    context: computeSurveyLeadsActionContext(context),
    domain: computeSurveyLeadsDomain(surveys),
  };
}
