// Public entry point: pure ports of Odoo 20 event_crm behavior (event lead
// rules, registration-to-lead values, the generation flow, the lead request
// batching and the lead actions). Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, searches, domain evaluation, mail and UTM
// writes, cron triggers and DML are not ported; docs/diff/event-crm.md maps
// every method to ported, gap or out of scope.

export type {
  FilterRegistration,
  FilterRegistrationsInput,
  FilterRegistrationsResult,
  ExistingLeadRegistrations,
  LeadRuleDefaults,
  LeadRuleDefaultsInput,
  LeadRuleFilter,
  LeadSalesTeamOnchangeInput,
  PlanRuleRegistrationsInput,
  PlanRuleRegistrationsResult,
  RuleRegistrationMatch,
} from './lib/lead-rule';
export {
  computeLeadRuleDefaults,
  filterRegistrations,
  onchangeLeadSalesTeamId,
  planRuleRegistrations,
} from './lib/lead-rule';

export type {
  DescriptionRegistration,
  GroupingRegistration,
  LeadDescriptionOptions,
  LeadGroup,
  RegistrationFieldType,
  RuleRegistrations,
  TrackedRegistration,
} from './lib/registration-tools';
export {
  convertRegistrationValue,
  escapeMarkup,
  getLeadContactFields,
  getLeadDescription,
  getLeadDescriptionFields,
  getLeadDescriptionRegistration,
  getLeadGrouping,
  getLeadTrackedValues,
  LEAD_CONTACT_FIELDS,
  LEAD_DESCRIPTION_FIELDS,
} from './lib/registration-tools';

export type {
  LeadContactOptions,
  LeadContactValues,
  ContactPartner,
  ContactRegistration,
} from './lib/registration-contact';
export { getLeadContactValues } from './lib/registration-contact';

export type {
  PartnerContactRef,
  PartnerValuesCurrent,
  PreparePartnerValuesInput,
  PreparedPartnerValues,
} from './lib/partner-values';
export { prepareValuesFromPartner } from './lib/partner-values';

export type { LeadValueRegistration, LeadValueRule, LeadValues } from './lib/lead-values';
export { getLeadValues } from './lib/lead-values';

export type {
  GenerationRegistration,
  GenerationRule,
  LeadGenerationPass,
  PlanLeadGenerationInput,
  PlanLeadGenerationResult,
  PlanRuleLeadValuesInput,
  PlanRuleLeadValuesResult,
  RuleLeadPlan,
} from './lib/lead-generation';
export { planLeadGeneration, planRuleLeadValues } from './lib/lead-generation';

export type {
  LeadRequestBatch,
  LeadRequestRef,
  PlanLeadRequestBatchInput,
  PlanLeadRequestCronInput,
  PlanLeadRequestCronResult,
  RequestRegistration,
} from './lib/lead-request';
export {
  EVENT_LEAD_REQUEST_UNIQUE_EVENT_MESSAGE,
  planLeadRequestBatch,
  planLeadRequestCron,
  REGISTRATIONS_BATCH_SIZE,
} from './lib/lead-request';

export type {
  ActionView,
  EventLeadCountRow,
  LeadWindowAction,
  PrepareLeadActionInput,
} from './lib/lead-actions';
export {
  computeEventLeadCount,
  computeRegistrationLeadCount,
  eventLeadActionDomain,
  prepareLeadAction,
  registrationLeadActionDomain,
} from './lib/lead-actions';

export type {
  EventLeadGenerationInput,
  EventLeadGenerationPlan,
  LeadGenerationNotification,
} from './lib/lead-generation-request';
export {
  computeLeadGenerationNotification,
  EVENT_MANAGER_ERROR,
  planEventLeadGeneration,
} from './lib/lead-generation-request';

export type {
  QuestionAnswerRuleAction,
  QuestionAnswerRuleContextInput,
} from './lib/question-answer';
export { prepareQuestionAnswerRuleAction } from './lib/question-answer';

export {
  computeMergedRegistrationIds,
  computeRegistrationCount,
  getLeadMergeFields,
} from './lib/lead-merge';

export type {
  LeadWriteValues,
  PlanLeadUpdatesInput,
  PlanLeadUpdatesResult,
  PlannedLeadWrite,
  UpdateLead,
  UpdateRegistration,
} from './lib/registration-update';
export { planLeadUpdates } from './lib/registration-update';

export {
  LEAD_CREATION_BASIS_VALUES,
  LEAD_CREATION_TRIGGER_VALUES,
  LEAD_TYPE_VALUES,
} from './lib/types';
export type { LeadCreationBasis, LeadCreationTrigger, LeadType } from './lib/types';

export type { Identified } from './lib/records';
export { findFirstNotNull, isOdooTruthy, pythonStr, sortedById } from './lib/records';
