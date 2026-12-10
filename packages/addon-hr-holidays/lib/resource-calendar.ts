// Pure port of hr.leave's working-schedule compute.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py:641-676
//   _compute_resource_calendar_id
// The employee calendars (_get_calendars) and the hr.version rows are
// inputs: the search and _read_group stay in the caller.

import { type CalendarDate, compareCalendarDates } from '@odoo/addon-resource';

export interface ResourceCalendarLeave {
  readonly id: bigint;
  readonly employeeId: bigint | null;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
}

/** An `hr.version` row of the employee, in the recordset order of _read_group. */
export interface LeaveContract {
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
  readonly resourceCalendarId: bigint | null;
}

export interface ResourceCalendarInput {
  readonly leaves: readonly ResourceCalendarLeave[];
  /** `env.company.resource_calendar_id`. */
  readonly companyCalendarId: bigint | null;
  /**
   * `employees._get_calendars(request_date_from)` per request date:
   * employee id to calendar id.
   */
  readonly employeeCalendars: ReadonlyMap<CalendarDate, ReadonlyMap<bigint, bigint>>;
  /** `hr.version` rows grouped by employee id. */
  readonly contractsByEmployee: ReadonlyMap<bigint, readonly LeaveContract[]>;
}

/**
 * `_compute_resource_calendar_id` (hr_leave.py:641-676): the company calendar
 * without employee or request dates; otherwise the employee's calendar on the
 * request start, overridden by the first contract overlapping the request.
 */
export function computeResourceCalendarIds(
  input: ResourceCalendarInput,
): ReadonlyMap<bigint, bigint | null> {
  const result = new Map<bigint, bigint | null>();
  for (const leave of input.leaves) {
    const { employeeId, requestDateFrom, requestDateTo } = leave;
    if (employeeId === null || requestDateFrom === null || requestDateTo === null) {
      result.set(leave.id, input.companyCalendarId);
      continue;
    }
    let calendar =
      input.employeeCalendars.get(requestDateFrom)?.get(employeeId) || input.companyCalendarId;
    const contracts = (input.contractsByEmployee.get(employeeId) ?? []).filter(
      (contract) =>
        compareCalendarDates(contract.dateStart, requestDateTo) <= 0 &&
        (contract.dateEnd === null || compareCalendarDates(contract.dateEnd, requestDateFrom) >= 0),
    );
    if (contracts.length > 0) {
      // Several overlapping contracts must share the same calendar, a
      // constraint guarantees it (hr_leave.py:672-675).
      calendar = contracts[0].resourceCalendarId;
    }
    result.set(leave.id, calendar);
  }
  return result;
}
