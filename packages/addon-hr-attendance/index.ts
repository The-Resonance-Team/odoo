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

export type {
  AttendanceManagerValues,
  DisplayAttendancesValues,
  HoursLastMonthResult,
  HoursLastMonthValues,
  LastAttendanceCandidate,
  MonthAttendance,
  OvertimeAttendance,
  PresenceStateValues,
} from './lib/employee-state';

export {
  computeAttendanceManager,
  computeAttendanceState,
  computeDisplayAttendances,
  computeHoursLastMonth,
  computeLastAttendanceId,
  computePresenceIcon,
  computePresenceState,
  computeTotalOvertime,
} from './lib/employee-state';

export type { HoursTodayResult, HoursTodayValues, TodayAttendance } from './lib/hours-today';

export { computeHoursToday } from './lib/hours-today';

export type {
  AttendanceWorkEntryTypeValues,
  PresenceControlResult,
  PresenceControlValues,
  WorkEntryTypeCandidate,
} from './lib/company-state';

export {
  computeAttendanceKioskUrl,
  computeAttendanceWorkEntryTypeId,
  computePresenceControl,
  urlJoin,
} from './lib/company-state';

export type { VersionRecord, VersionsByEmployeeAndDateValues } from './lib/version-selection';

export { getVersionsByEmployeeAndDate } from './lib/version-selection';
