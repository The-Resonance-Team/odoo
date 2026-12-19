// Public entry point: pure ports of Odoo 20 hr_calendar behavior
// (res.partner attendee schedules and business hours, calendar.event
// availability intervals, hr.employee work locations and the homework
// location wizard reads). Implementation lives in lib/ and is private
// (packages/README.md). ORM writes, searches, views, assets and the
// frontend are not ported; docs/diff/hr-calendar.md maps every method.

export type { WallParts, TimeOfDay } from './lib/timezone';
export {
  MAX_TIME,
  MIN_TIME,
  addDaysInTimeZone,
  combineWallDateAndTime,
  formatTimeHm,
  reinterpretAtWallTime,
  wallDate,
  wallParts,
  wallToInstant,
  weekdayIndex,
} from './lib/timezone';

export { intersectAll, sumIntervals } from './lib/intervals';

export type { AttendeePeriod, AttendeeScheduleInput, BusinessHours } from './lib/business-hours';
export {
  computeUnusualDays,
  formatFullcalendarBusinessHours,
  getAttendeePeriod,
  getUnusualDays,
  getWorkingDaysForAllAttendees,
  getWorkingHoursForAllAttendees,
  intervalToBusinessHours,
  intervalsToBusinessDays,
} from './lib/business-hours';

export type {
  AttendeeEmployee,
  CalendarPeriod,
  DomainLeaf,
  EmployeeSchedulePeriods,
  ScheduleInput,
} from './lib/schedule';
export {
  getEmployeesFromAttendees,
  getEmployeesFromAttendeesDomain,
  getSchedule,
} from './lib/schedule';

export type {
  CalendarEventRef,
  CompleteCalendarEvent,
  EventBounds,
  UnavailablePartnerInput,
  UnusualDaysPeriod,
} from './lib/event-availability';
export {
  checkEmployeesAvailabilityForEvent,
  computeUnavailablePartnerIds,
  formatUnusualDaysPeriod,
  getEventsIntervals,
  getEventsOverallBounds,
  isCompleteEvent,
  usesPartnerUnusualDays,
} from './lib/event-availability';

export type {
  DayField,
  EmployeeLocationInfo,
  EmployeeLocationInfoInput,
  WorkLocationDayValue,
  WorkLocationEmployee,
  WorkLocationException,
  WorkLocationExceptionValue,
  WorkLocationInfo,
  WorkLocationRef,
  WorklocationCandidate,
} from './lib/worklocation';
export {
  DAYS,
  computeDayWeekString,
  findWorklocationEmployeeIds,
  getEmployeeLocationInfo,
  getWorklocation,
  getWorklocationExceptionsDomain,
} from './lib/worklocation';
