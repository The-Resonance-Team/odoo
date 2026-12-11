// Public entry point: pure ports of Odoo 20 maintenance models.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, access rules, views, crons and DML are not ported;
// docs/diff/maintenance-core.md maps every method to ported, unknown or out
// of scope.

export type { CalendarDate } from '@odoo/addon-resource';

export type { OdooDateTime, RepeatUnit } from './lib/dates';
export { addHours, addMonths, addRepeatInterval, compareOdooDateTimes, dateOf } from './lib/dates';

export type { DomainLeaf, OdooDomain } from './lib/maintenance-common';
export { isOdooTruthy, pythonRound, toOdooInteger, unionIds } from './lib/maintenance-common';

export type {
  RequestStageUpdate,
  RequestStageValues,
  StageGroup,
  StageRecord,
} from './lib/maintenance-stage';
export { compareStageOrder, computeStageId } from './lib/maintenance-stage';

export {
  CATEGORY_UNLINK_MESSAGE,
  CLOSED_MAINTENANCE_STATES,
  OPEN_MAINTENANCE_STATES,
  checkCategoryUnlink,
  computeCategoryEquipmentCount,
  computeCategoryFold,
  computeCategoryMaintenanceCounts,
} from './lib/maintenance-equipment-category';
export type { CategoryMaintenanceCounts } from './lib/maintenance-equipment-category';

export type { MaintenanceRequestStatRow, MaintenanceRequestStats } from './lib/maintenance-mixin';
export {
  computeMaintenanceCounts,
  computeMaintenanceRequestStats,
  computeMixinTeamId,
} from './lib/maintenance-mixin';

export {
  SERIAL_NO_UNIQUE_MESSAGE,
  checkSerialNoUnique,
  computeAssignmentValues,
  computeCategoryOnchange,
  computeEquipmentDisplayName,
  computeIsAssigned,
  computeOwner,
  computeReadGroupCategoryDomain,
  computeTrackLogSubtype,
  searchIsAssignedDomain,
} from './lib/maintenance-equipment';

export {
  REPEAT_INTERVAL_MESSAGE,
  SCHEDULE_BOTH_MESSAGE,
  SCHEDULE_ORDER_MESSAGE,
  checkRepeatInterval,
  checkScheduleInterval,
  compareRequestOrder,
  computeDuration,
  computeRecurringMaintenance,
  computeScheduleEnd,
} from './lib/maintenance-request-dates';

export type { TeamRecord } from './lib/maintenance-request-stage';
export {
  computeDefaultTeamId,
  computeMaintenanceTeamId,
  computeStageSearchDomain,
  computeUserIds,
} from './lib/maintenance-request-stage';

export type {
  AliasCreationValues,
  TodoRequestCounts,
  TodoRequestRow,
} from './lib/maintenance-team';
export {
  computeAliasCreationValues,
  computeTeamEquipmentCount,
  computeTodoRequestCounts,
} from './lib/maintenance-team';

export type { RecurringCopyPlan } from './lib/maintenance-request-write';
export {
  collectRequestPartnerIds,
  computeCancelRequestPlan,
  computeCreateCloseDate,
  computeNewFollowerPartnerIds,
  computeRequestTrackLogSubtype,
  computeResetRequestPlan,
  computeWriteCloseDate,
  planRecurringCopy,
  planRequestFollowerSubscribe,
  shouldResetStateOnStageChange,
} from './lib/maintenance-request-write';
