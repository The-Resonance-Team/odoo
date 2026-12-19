// Public entry point: pure ports of Odoo 20 base_automation behavior.
// Implementation lives in lib/ and is private (packages/README.md); tests
// import only this file. The port covers the trigger tables and hook
// decisions, the trigger-dependent computes, the pre/post filter decisions,
// the field-watch change detection, the execution de-duplication and order,
// the time-based scheduling values and search windows, the validation checks
// and the ir.actions.server extensions. The ORM, safe_eval, the webhook
// controller, the cron transaction, the registry patching and the views are
// not ported; docs/diff/base-automation.md maps every method to ported, gap
// or out of scope.

export type { Domain, DomainLeaf } from './lib/domain';
export { andDomainLeaf } from './lib/domain';

export type {
  AutomationTrigger,
  HookKind,
  MailTrigger,
  MessageAuthor,
  PostedMessage,
  TimeTrigger,
} from './lib/triggers';
export {
  CREATE_TRIGGERS,
  CREATE_WRITE_SET,
  MAIL_TRIGGERS,
  TIME_TRIGGERS,
  WRITE_TRIGGERS,
  getActionsSearchDomain,
  hooksForTrigger,
  isCreateTrigger,
  isMailTrigger,
  isTimeTrigger,
  isWriteTrigger,
  mailTriggerForMessage,
  shouldSkipMessageAutomation,
} from './lib/triggers';

export type {
  FieldRefModelNameInput,
  FilterDomainInput,
  FilterPreDomainInput,
  TriggerFieldCriteria,
  TriggerFieldSelector,
} from './lib/trigger-fields';
export {
  computeFilterDomain,
  computeFilterPreDomain,
  computeOnChangeFieldIds,
  computeTrigger,
  computeTriggerFieldIds,
  computeTrgDateId,
  computeTrgFieldRef,
  computeTrgFieldRefModelName,
  computeTrgSelectionFieldId,
  onchangeTriggerFieldIds,
  previousDomain,
  triggerFieldSelector,
} from './lib/trigger-fields';

export type {
  AutomationDelay,
  CalendarKeepInput,
  CronInterval,
  CronIntervalType,
  CronWrite,
  CronWriteInput,
  DateRangeData,
  DateRangeDataInput,
  DateRangeOnchangeInput,
  TimeRangeType,
} from './lib/time-range';
export {
  TIME_RANGE_FACTORS,
  addDateRange,
  addMonths,
  computeTrgDateRangeData,
  cronIntervalForAutomations,
  cronWriteValues,
  dateRangeFactor,
  intervalMinutes,
  keepsTrgDateCalendar,
  onchangeTrgDateRange,
} from './lib/time-range';

export type {
  CalendarFilterInput,
  TimeSearchInput,
  TimeSearchPlan,
  TimeWindow,
} from './lib/time-search';
export { computeTimeSearchPlan, filterCalendarRecords } from './lib/time-search';

export type {
  ActionModelRef,
  ExecutionStep,
  FilterDecision,
  OnchangeRule,
  ProcessInput,
  ProcessPlan,
  TriggerFieldCheck,
  UpdateKinds,
} from './lib/execution';
export {
  CRITICAL_FIELDS,
  FULL_UPDATE,
  RANGE_FIELDS,
  actionServerIdsToRemove,
  checkTriggerFields,
  executionOrder,
  hasTriggerOnchange,
  planAutomationProcess,
  planFilter,
  updateKindsForChangedFields,
} from './lib/execution';

export type {
  ActionModel,
  ActionModelViolation,
  ChildAction,
  MailTriggerCheck,
  MailTriggerViolation,
  TimeTriggerCheck,
  TimeTriggerViolation,
  TriggerOnchangeWarning,
  TriggerStateViolation,
} from './lib/checks';
export {
  MAIL_ACTION_STATES,
  checkActionServerModel,
  checkMailTrigger,
  checkTimeTrigger,
  checkTriggerState,
  onchangeTriggerWarning,
} from './lib/checks';

export type {
  ActionModelWarningInput,
  ActionWarning,
  AutomationAction,
  AutomationUrlInput,
  AvailableModelInput,
} from './lib/actions';
export {
  AUTOMATION_ACTION_USAGE,
  AUTOMATION_CHILD_LEAF,
  AUTOMATION_WARNING_DEPENDS,
  automationModelMismatchWarning,
  automationWarningDepends,
  computeAutomationUrl,
  computeAvailableModelIds,
  getChildrenDomain,
  openAutomationAction,
} from './lib/actions';

export type { JobLogLevel } from './lib/misc';
export { PATCHED_METHOD_NAMES, extractDomainFieldNames, jobLogLevel } from './lib/misc';
