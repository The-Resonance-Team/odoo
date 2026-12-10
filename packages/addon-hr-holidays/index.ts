// Public entry point: pure ports of Odoo 20 hr.leave request core.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, the approval state machine, mail, attendance/work-entry creation and
// DML are not ported; docs/diff/hr-holidays-leave.md maps every method to
// ported, gap or out of scope.

export type {
  AllowedRequestDurationsInput,
  RequestDuration,
  RequestUnit,
} from './lib/allowed-durations';
export { computeAllowedRequestDurations } from './lib/allowed-durations';

export type { HalfDayPeriod, RequestPosition, RequestPositionInput } from './lib/request-position';
export {
  computeRequestDateHourFrom,
  computeRequestDateHourTo,
  computeRequestDateHours,
} from './lib/request-position';

export type {
  DateFromTo,
  DateFromToInput,
  HourFromToInput,
  HourSourceInput,
} from './lib/date-from-to';
export { computeDateFromTo, getHourFromTo } from './lib/date-from-to';

export type { Duration, LeaveDurationInput, PublicHoliday } from './lib/duration-types';
export type { DurationComputeInput } from './lib/duration';
export { computeLeaveDuration, getLeaveDurations } from './lib/duration';

export type { CompanyIdInput } from './lib/company-department';
export { computeCompanyId, computeDepartmentId } from './lib/company-department';

export type {
  LeaveContract,
  ResourceCalendarInput,
  ResourceCalendarLeave,
} from './lib/resource-calendar';
export { computeResourceCalendarIds } from './lib/resource-calendar';

export type { TzInput, TzMismatchInput } from './lib/tz-fields';
export { computeTz, computeTzMismatch } from './lib/tz-fields';

export type { LastSeveralDaysInput } from './lib/last-several-days';
export { computeLastSeveralDays } from './lib/last-several-days';

export type {
  ContractCheckInput,
  ContractCheckLeave,
  LeaveContractVersion,
} from './lib/contract-check';
export { checkContracts } from './lib/contract-check';

export type {
  DateCheckInput,
  DateCheckLeave,
  DateStateCheckInput,
  DateStateLeave,
  MaxAbsencePerDayInput,
} from './lib/date-checks';
export { checkDate, checkDateState, checkMaxAbsencePerDay } from './lib/date-checks';
