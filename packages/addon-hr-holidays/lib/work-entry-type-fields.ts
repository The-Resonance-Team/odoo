// Field values of Odoo 20 hr.work.entry.type (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py:38-126
// (pinned 67611077d3ee). Storage lives in pkg-db; this module holds the
// selection values and defaults the pure behavior reads, plus the SQL-level
// negative cap.

export type CountAs = 'working_time' | 'absence';
export type RequestUnit = 'day' | 'half_day' | 'hour';
export type UnitOfMeasure = 'hour' | 'day';
export type CountDaysAs = 'working' | 'calendar';
export type LeaveValidationType = 'no_validation' | 'hr' | 'manager' | 'both';

/** The scalar field defaults of the model (:38-126). */
export interface WorkEntryTypeDefaults {
  readonly createCalendarMeeting: boolean;
  readonly hideOnDashboard: boolean;
  readonly leaveValidationType: LeaveValidationType;
  readonly requiresAllocation: boolean;
  readonly employeeRequests: boolean;
  readonly allocationValidationType: LeaveValidationType;
  readonly requestUnit: RequestUnit;
  readonly unitOfMeasure: UnitOfMeasure;
  readonly unpaid: boolean;
  readonly includePublicHolidaysInDuration: boolean;
  readonly supportDocument: boolean;
  readonly allowRequestOnTop: boolean;
  readonly countDaysAs: CountDaysAs;
  readonly allowsNegative: boolean;
  readonly timeOffSelectable: boolean;
}

/**
 * Defaults read off the field declarations: create_calendar_meeting (:38-43),
 * hide_on_dashboard (:45), leave_validation_type (:67-71), requires_allocation
 * (:72), employee_requests (:73-76), allocation_validation_type (:77-86),
 * request_unit (:89-94), unit_of_measure (:95-97), unpaid (:98),
 * include_public_holidays_in_duration (:99), support_document (:102),
 * allow_request_on_top (:103-105), count_days_as (:109-113), allows_negative
 * (:115-117) and time_off_selectable (:126).
 */
export const WORK_ENTRY_TYPE_DEFAULTS: WorkEntryTypeDefaults = {
  createCalendarMeeting: true,
  hideOnDashboard: false,
  leaveValidationType: 'hr',
  requiresAllocation: true,
  employeeRequests: false,
  allocationValidationType: 'hr',
  requestUnit: 'day',
  unitOfMeasure: 'hour',
  unpaid: false,
  includePublicHolidaysInDuration: false,
  supportDocument: false,
  allowRequestOnTop: false,
  countDaysAs: 'working',
  allowsNegative: false,
  timeOffSelectable: true,
};

export const NEGATIVE_CAP_ERROR =
  'The maximum excess amount should be greater than 0. If you want to set 0, disable the negative cap instead.';

/**
 * `_check_negative` (:122-125): `CHECK(NOT allows_negative OR
 * max_allowed_negative > 0)`. A NULL maximum passes the SQL check, as NULL is
 * neither true nor false.
 */
export function checkNegativeCap(
  allowsNegative: boolean,
  maxAllowedNegative: number | null,
): string | null {
  if (allowsNegative && maxAllowedNegative != null && maxAllowedNegative <= 0) {
    return NEGATIVE_CAP_ERROR;
  }
  return null;
}
