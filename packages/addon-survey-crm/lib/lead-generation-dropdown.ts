// The LeadGenerationDropdown patch
// (static/src/components/lead_generation_dropdown/crm_lead_gen_element.js:1-31).
// Source: odoo-old/addons/survey_crm/static (pinned 67611077d3ee).
// The dropdown state, the ORM call and doAction are browser services and stay
// with the caller; only the element values and the context are pure.

import type { Id } from '@odoo/addon-survey';

/** The survey module entry the patch looks up. */
export const SURVEY_MODULE_XML_ID = 'base.module_survey';
export const SURVEY_MODEL = 'survey.survey';
/** MODULE_STATUS.INSTALLED of the crm dropdown. */
export const MODULE_STATUS_INSTALLED = 'installed';

export interface LeadGenerationSurveyContext {
  readonly default_team_id?: Id;
}

/** The context passed to `action_load_survey_template_sample`. */
export function computeLeadGenerationSurveyContext(
  defaultTeamId: Id | null,
): LeadGenerationSurveyContext {
  return defaultTeamId ? { default_team_id: defaultTeamId } : {};
}

export interface SurveyDropdownElement {
  readonly moduleXmlId: string;
  readonly onClick?: () => void;
  readonly status?: string;
  readonly model?: string | null;
}

/** The survey element of the dropdown content, if present. */
export function findSurveyDropdownElement<T extends { readonly moduleXmlId: string }>(
  elements: readonly T[],
): T | undefined {
  return elements.find((element) => element.moduleXmlId === SURVEY_MODULE_XML_ID);
}

export interface PreparedSurveyDropdownElement extends SurveyDropdownElement {
  readonly onClick: () => void;
  readonly status: string;
  readonly model: string;
}

/**
 * The `Object.assign` on the survey element: its click handler, the installed
 * status and the survey model. A new object is returned; the input is not
 * mutated.
 */
export function prepareSurveyLeadGenerationElement(
  element: SurveyDropdownElement,
  onClick: () => void,
): PreparedSurveyDropdownElement {
  return { ...element, onClick, status: MODULE_STATUS_INSTALLED, model: SURVEY_MODEL };
}
