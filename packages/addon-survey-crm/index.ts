// Public entry point: pure ports of Odoo 20 survey_crm behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/survey_crm.md maps every method to ported, gap or out of scope.
// Source: odoo-old/addons/survey_crm (pinned 67611077d3ee).
//
// A survey.crm value is one plain object: the caller loads the recordset and
// passes its fields. No ORM, database, action lookup, browser service,
// QWeb view or translation is ported.

// The record shapes the helpers read (survey.survey, survey.question,
// survey.user_input, survey.user_input.line).
export type {
  SurveyQuestionValues,
  SurveyValues,
  UserInputLineValues,
  UserInputValues,
} from './lib/types';

// survey.survey and survey.question lead-generation computes and lead count
// (survey_question.py:12-16, survey_survey.py:15-28).
export type {
  LeadCountGroup,
  QuestionLeadGenerationValues,
  SurveyLeadGenerationValues,
  SurveyReference,
} from './lib/lead-generation';
export {
  computeLeadCount,
  computeQuestionGenerateLead,
  computeSurveyGenerateLead,
  isLeadGeneratingQuestionType,
  isLeadGeneratingSurveyType,
  LEAD_GENERATING_QUESTION_TYPES,
  LEAD_GENERATING_SURVEY_TYPES,
  surveyUtmReference,
} from './lib/lead-generation';

// The HTML lead description and its nickname/mail collection
// (survey_user_input.py:96-215).
export type { LeadDescriptionValues } from './lib/lead-description';
export { escapeHtml, prepareLeadDescription } from './lib/lead-description';

// Common and per-input lead values (survey_user_input.py:48-94).
export type {
  CommonSurveyLeadValues,
  CommonSurveyLeadValuesInput,
  UserInputLeadValues,
  UserInputLeadValuesInput,
} from './lib/lead-values';
export { computeCommonSurveyLeadValues, computeUserInputLeadValues } from './lib/lead-values';

// Creation decisions and the create plan (survey_user_input.py:11-46,
// survey_survey.py:30-36).
export type { GroupedUserInputs, PlannedLead, SurveyLeadContext } from './lib/lead-creation';
export {
  filterUserInputsGeneratingLeads,
  filterUserInputsSinceSessionStart,
  groupUserInputsBySurvey,
  hasGeneratingSuggestedAnswer,
  planLeadCreation,
  shouldCreateLeadsOnDone,
} from './lib/lead-creation';

// The survey leads action values (survey_survey.py:38-51).
export type { SurveyLeadsActionValues } from './lib/lead-actions';
export {
  computeSurveyLeadsAction,
  computeSurveyLeadsActionContext,
  computeSurveyLeadsDomain,
} from './lib/lead-actions';

// The Lead Qualification template data and defaults
// (models/templates/survey_survey.py:8-95).
export type {
  LeadQualificationTemplateValues,
  SurveyTemplateData,
  TemplateQuestion,
  TemplateSuggestedAnswer,
} from './lib/survey-template';
export {
  isLeadQualificationTemplate,
  LEAD_QUALIFICATION_TEMPLATE_DATA,
  LEAD_QUALIFICATION_TEMPLATE_KEY,
  mergeSurveyTemplatesData,
  prepareLeadQualificationTemplateValues,
} from './lib/survey-template';

// The frontend lead-generation dropdown element and context
// (static/src/components/lead_generation_dropdown/crm_lead_gen_element.js).
export type {
  LeadGenerationSurveyContext,
  PreparedSurveyDropdownElement,
  SurveyDropdownElement,
} from './lib/lead-generation-dropdown';
export {
  computeLeadGenerationSurveyContext,
  findSurveyDropdownElement,
  MODULE_STATUS_INSTALLED,
  prepareSurveyLeadGenerationElement,
  SURVEY_MODEL,
  SURVEY_MODULE_XML_ID,
} from './lib/lead-generation-dropdown';
