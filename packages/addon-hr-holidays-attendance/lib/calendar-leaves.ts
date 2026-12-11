// Pure parts of the hr_holidays_attendance resource.calendar.leaves extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/resource_calendar_leaves.py:10-80
// (pinned 67611077d3ee). The searches, the process call and the create/write/
// unlink plumbing stay in the caller.

/** One resource.calendar.leaves record, reduced to the fields the plan reads. */
export interface CalendarLeave {
  readonly id: bigint;
  /** `resource_id`; null makes the leave a public holiday. */
  readonly resourceId: bigint | null;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date | null;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date | null;
  /** `calendar_id`; null when the leave applies company-wide. */
  readonly calendarId: bigint | null;
  /** `company_id`; null when unset. */
  readonly companyId: bigint | null;
}

/** One hr.employee, reduced to the two fields the domains filter on. */
export interface CalendarLeaveEmployee {
  readonly id: bigint;
  readonly resourceCalendarId: bigint | null;
  readonly companyId: bigint | null;
}

/** One `(employee, date_from, date_to)` tuple of `_get_time_rule_affected`. */
export interface AffectedEmployee {
  readonly employeeId: bigint;
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

/**
 * `_get_time_rule_affected` (:10-50): a public holiday (a leave without a
 * resource, with both dates) affects the employees of its schedule, or else of
 * its company; a holiday with neither schedule nor company affects everyone.
 * The employees are the universe the OR domain searches (company in the
 * global holidays' companies, or schedule in the calendar holidays'), then
 * filtered per holiday. The result keeps Odoo's holiday-then-employee order.
 */
export function getTimeRuleAffected(
  leaves: readonly CalendarLeave[],
  employees: readonly CalendarLeaveEmployee[],
): AffectedEmployee[] {
  const publicHolidays = leaves.filter(
    (leave) => leave.resourceId === null && leave.dateFrom !== null && leave.dateTo !== null,
  );
  if (publicHolidays.length === 0) return [];

  const globalLeaves = publicHolidays.filter((leave) => leave.calendarId === null);
  const calendarLeaves = publicHolidays.filter((leave) => leave.calendarId !== null);

  const companyIds = new Set<bigint>();
  for (const leave of globalLeaves) {
    if (leave.companyId !== null) companyIds.add(leave.companyId);
  }
  const calendarIds = new Set<bigint>();
  for (const leave of calendarLeaves) {
    if (leave.calendarId !== null) calendarIds.add(leave.calendarId);
  }

  const hasGlobalDomain = globalLeaves.length > 0;
  const hasCalendarDomain = calendarLeaves.length > 0;
  if (!hasGlobalDomain && !hasCalendarDomain) return [];

  const allEmployees = employees.filter((employee) => {
    const inGlobal = hasGlobalDomain
      ? companyIds.size === 0 || (employee.companyId !== null && companyIds.has(employee.companyId))
      : false;
    const inCalendar = hasCalendarDomain
      ? employee.resourceCalendarId !== null && calendarIds.has(employee.resourceCalendarId)
      : false;
    return inGlobal || inCalendar;
  });
  if (allEmployees.length === 0) return [];

  const affected: AffectedEmployee[] = [];
  for (const leave of publicHolidays) {
    const dateFrom = leave.dateFrom as Date;
    const dateTo = leave.dateTo as Date;
    let matched: readonly CalendarLeaveEmployee[];
    if (leave.calendarId !== null) {
      matched = allEmployees.filter((employee) => employee.resourceCalendarId === leave.calendarId);
    } else if (leave.companyId !== null) {
      matched = allEmployees.filter((employee) => employee.companyId === leave.companyId);
    } else {
      matched = allEmployees;
    }
    for (const employee of matched) {
      affected.push({ employeeId: employee.id, dateFrom, dateTo });
    }
  }
  return affected;
}

/**
 * `write` (:65-67): a write of one of these fields re-runs the time rules for
 * the old and the new values.
 */
export function affectsTimeRules(vals: Readonly<Record<string, unknown>>): boolean {
  return ['date_from', 'date_to', 'resource_id', 'calendar_id'].some((field) =>
    Object.prototype.hasOwnProperty.call(vals, field),
  );
}
