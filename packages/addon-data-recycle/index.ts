// Public entry point: pure ports of Odoo 20 data_recycle behavior
// (data_recycle.model and data_recycle.record computes, constraint,
// onchange, rule-domain building, recycle planning and notification
// scheduling). Implementation lives in lib/ and is private
// (packages/README.md). The ORM searches and writes, mail notifications,
// views, data and cron wiring are not ported; docs/diff/data-recycle.md maps
// every method to ported, gap or out of scope.

export type { CalendarDate, DateParts, Relativedelta, RelativedeltaUnit } from './lib/date-delta';
export {
  daysInMonth,
  formatCalendarDate,
  formatNaiveDateTime,
  makeCalendarDate,
  negateRelativedelta,
  parseCalendarDate,
  shiftCalendarDate,
  shiftNaiveDateTime,
} from './lib/date-delta';

export type {
  Domain,
  RecycleRuleInput,
  RecycleSearchInput,
  RecycleSearchPlan,
  RecycleTimeField,
} from './lib/recycle-rule';
export { buildRecycleRuleDomain, planRecycleSearch, splitEvery } from './lib/recycle-rule';

export type { RecycleModelPlan, RecyclePlanSource } from './lib/recycle-plan';
export { DR_CREATE_STEP_AUTO, DR_CREATE_STEP_MANUAL, planRecycleRecords } from './lib/recycle-plan';

export type {
  RecycleActionCheckInput,
  RecycleModeWarning,
  RecycleModelNameInput,
  RefreshRecycleActionInput,
  RefreshRecycleActionPlan,
} from './lib/recycle-model';
export {
  buildOpenRecordsContext,
  checkRecycleAction,
  computeRecycleDomain,
  computeRecycleModelName,
  onchangeRecycleMode,
  planRefreshRecycleAction,
  RECYCLE_MODEL_DEFAULTS,
  shouldOpenRecordsAfterRecycle,
  shouldUnlinkRecycleRecordsOnWrite,
} from './lib/recycle-model';

export type { NotificationDueInput, NotifyDelta } from './lib/recycle-notification';
export {
  computeNotificationCutoff,
  computeNotifyDelta,
  isNotificationDue,
  selectNotificationPartnerIds,
} from './lib/recycle-notification';

export type {
  RecycleCompanyInput,
  RecycleOriginalRecord,
  RecycleRecordRef,
  RecycleValidationPlan,
} from './lib/recycle-record';
export {
  computeRecycleRecordCompanyId,
  computeRecycleRecordName,
  getRecycleRecordCompanyId,
  groupRecordIdsByModel,
  planRecycleValidation,
} from './lib/recycle-record';
