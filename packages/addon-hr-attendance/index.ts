// Public entry point: pure ports of Odoo 20 hr.attendance record computes and
// checks. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, check-in/out actions, kiosk, websocket, crons, time-rule writes
// and DML are not ported; docs/diff/hr-attendance.md maps every method.

export type {
  AllowedWorkEntryTypeValues,
  ColorComputeValues,
  DateComputeValues,
  DisplayNameComputeValues,
  ManagerComputeResult,
  ManagerComputeValues,
  ManagerRights,
  WorkEntryTypeDomain,
  WorkEntryTypeDomainLeaf,
  WorkEntryTypeDomainValues,
  WorkedHoursComputeValues,
} from './lib/attendance-computes';

export {
  computeAllowedWorkEntryTypeIds,
  computeCanEdit,
  computeColor,
  computeDate,
  computeDayOfDate,
  computeDisplayName,
  computeIsManager,
  computeWorkedHours,
  getWorkEntryTypeDomain,
} from './lib/attendance-computes';

export type {
  BreakDurationCheckValues,
  CheckInCheckOutValues,
  OtherAttendance,
  ValidityCheckValues,
} from './lib/attendance-checks';

export {
  checkBreakDuration,
  checkValidity,
  checkValidityCheckInCheckOut,
} from './lib/attendance-checks';

export type {
  BreakAttendance,
  BreakDurationWithinPeriodValues,
  LocalizedTimesValues,
} from './lib/attendance-breaks';

export { getBreakDurationWithinPeriod, getLocalizedTimes } from './lib/attendance-breaks';

// Presence and auto check-out time rules (#256).
export type {
  HrPresenceState,
  PresenceCheckResult,
  PresenceCheckValues,
  PresenceStateValues,
} from './lib/presence';
export { computePresenceCheck, computePresenceState } from './lib/presence';

export type {
  AutoCheckOutAttendance,
  AutoCheckOutToleranceValues,
  AutoCheckOutWrite,
  PreviousAttendance,
  SpecificTimeCheckOutValues,
} from './lib/auto-check-out';
export {
  AUTO_CHECK_OUT_MODE,
  computeAutoCheckOutSpecificTime,
  computeAutoCheckOutTolerance,
} from './lib/auto-check-out';

export type {
  OccupiedAttendance,
  SourceExtraField,
  TimeRuleDeficitOccupiedValues,
  TimeRuleOutputArgs,
  TimeRuleOutputSource,
  TimeRuleOutputValues,
  TimeRuleRemainderVals,
  TimeRuleRemainderValues,
  TimeRuleSourceDomain,
  TimeRuleSourceDomainLeaf,
} from './lib/time-rule';
export {
  getSourceExtraFieldsDomain,
  getTimeRuleBreakHours,
  getTimeRuleDeficitOccupied,
  getTimeRuleOutputVals,
  getTimeRuleRemainderVals,
  getWriteSourceExtraSourceFields,
} from './lib/time-rule';
