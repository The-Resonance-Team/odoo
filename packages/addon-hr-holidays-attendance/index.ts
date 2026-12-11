// Public entry point: pure ports of the Odoo 20 hr_holidays_attendance
// models. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, searches, views, data, mail templates and DML are not ported;
// docs/diff/hr-holidays-attendance.md maps every method to ported, partly
// ported, out of scope or unknown.

export {
  attendanceIdsOnUnlink,
  INVALID_STATES,
  planAttendanceCreditReversal,
  TIME_FIELDS,
} from './lib/attendance-reversal';
export type { AttendanceReversalRow, AttendanceReversalValues } from './lib/attendance-reversal';

export {
  COMPANY_ATTENDANCE_WORK_ENTRY_TYPE_DOMAIN,
  getAttendanceWorkEntryTypeDomain,
} from './lib/work-entry-type-domain';

export {
  computeHoursLastMonth,
  getHoursLastMonthBounds,
  mergeOvertimeHours,
} from './lib/employee-overtime';
export type {
  AttendanceDataEntry,
  HoursLastMonthGroup,
  OvertimeAttendanceRow,
  OvertimeRow,
} from './lib/employee-overtime';

export {
  checkWorkedHours,
  computeFrequency,
  computeYearlyGain,
  getHourlyFrequencies,
  WORKED_HOURS_FREQUENCY,
} from './lib/accrual-level-worked-hours';
export type { WorkedHoursCheckValues, YearlyGainValues } from './lib/accrual-level-worked-hours';

export { computeWorkEntryProrata } from './lib/allocation-prorata';
export type { ValidatedAttendance, WorkEntryProrataValues } from './lib/allocation-prorata';

export { computeTimeRuleLeaveDisplayName } from './lib/leave-display-name';
export type { TimeRuleLeaveDisplayNameValues } from './lib/leave-display-name';

export { planAttendanceOutputCredits } from './lib/time-rule-output';
export type { AttendanceOutputAllocationValues } from './lib/time-rule-output';
// The allocation row and plan types are part of the signature above.
export type { AllocationCreditPlan, AllocationCreditRow } from '@odoo/addon-hr-holidays';

export {
  getMoreValsAttendanceInterval,
  getRealAttendances,
  getValidLeaveIntervals,
  getWorkEntrySourceFields,
  hasStaticWorkEntries,
  planAttendanceIntervals,
  resolveIntervalsBySequence,
  shouldAdaptToCalendar,
} from './lib/version-attendance';
export type {
  RealAttendancesValues,
  SequencedPayload,
  ValidLeaveIntervalContext,
  VersionAttendanceFlag,
} from './lib/version-attendance';

export { planVersionAttendanceWorkEntries } from './lib/version-attendance-entries';
export type {
  AttendanceRecord,
  AttendanceWorkEntryValues,
  VersionAttendanceInfo,
  VersionAttendancePlan,
  VersionAttendanceValues,
  WorkEntryTypeRef,
  WorkingTimeLeave,
} from './lib/version-attendance-entries';

export { isLeaveAttendanceReportBlacklisted } from './lib/menu-blacklist';
export type { MenuBlacklistValues } from './lib/menu-blacklist';

export { affectsTimeRules, getTimeRuleAffected } from './lib/calendar-leaves';
export type { AffectedEmployee, CalendarLeave, CalendarLeaveEmployee } from './lib/calendar-leaves';

export type { WallClock } from './lib/tz';
export {
  localDayEnd,
  localDayOf,
  localDayStart,
  pythonRound,
  startOfLocalMonth,
  timeZoneOffset,
  wallClockAt,
  wallClockToUtc,
} from './lib/tz';
