// Public entry point: pure ports of Odoo 20 hr_work_entry master data.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, the export wizard, the cron, security and DML are not ported;
// docs/diff/hr-work-entry-master.md maps every method to ported, gap or out of
// scope.

export type { CountAs, WorkEntryTypeRef } from './lib/work-entry-type';

export type {
  CodeUnicityValues,
  CopyWorkEntryTypeValues,
  WorkEntryTypeCountryGroup,
} from './lib/work-entry-type';
export {
  checkCodeUnicity,
  checkCountryId,
  computeResourceCalendarSelectable,
  copyWorkEntryTypeCode,
  COUNTRY_ID_ERROR,
} from './lib/work-entry-type';

// res.company extensions.
export type {
  CountryScopedType,
  AllowedWorkEntryTypeValues,
  DefaultAttendanceWorkEntryTypeValues,
} from './lib/company';
export { computeAllowedWorkEntryTypeIds, getDefaultAttendanceWorkEntryTypeId } from './lib/company';

// resource.calendar, resource.calendar.attendance and resource.calendar.leaves
// extensions.
export type {
  AttendanceAllowedWorkEntryTypeValues,
  AttendanceDisplayNameValues,
  AttendanceInterval,
  CalendarAttendance,
  CheckAttendanceWorkEntryTypeValues,
  CountAs as CalendarCountAs,
  LeaveAllowedWorkEntryTypeValues,
  LeaveWorkEntryTypeValues,
  ResourceCalendarLeave,
  WorkEntryTypeRef as CalendarWorkEntryTypeRef,
} from './lib/calendar';
export {
  checkAttendanceWorkEntryTypeId,
  computeAttendanceAllowedWorkEntryTypeIds,
  computeAttendanceDisplayName,
  computeLeaveAllowedWorkEntryTypeIds,
  computeLeaveWorkEntryTypeIds,
  copyLeaveVals,
  formatDuration,
  getReferenceHoursPerDay,
  isWorkPeriod,
  removeAbsenceIntervals,
} from './lib/calendar';

// hr.employee extensions.
export type { DateLike, GenerateWorkEntryDates } from './lib/employee';
export { planGenerateWorkEntries, toDate } from './lib/employee';
