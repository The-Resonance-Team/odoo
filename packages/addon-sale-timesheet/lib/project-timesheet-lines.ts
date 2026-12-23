// Pure ports of the sale_timesheet project writes that keep timesheets in
// sync with their sale line and employee mappings.
// Source: odoo-old/addons/sale_timesheet/models/project_project.py
// (pinned 67611077d3ee)
//   _compute_sale_line_id        :176-182
//   write                        :204-209
//   _update_timesheets_sale_line_id :211-234
// The read groups, filtered/grouped recordsets and writes are the caller's.

import type { PricingType } from './timesheet-sale-line';

/** `_compute_sale_line_id`: only a partner project at employee rate without a line. */
export function shouldComputeProjectSaleLineId(values: {
  readonly saleLineId: bigint | null;
  readonly partnerId: bigint | null;
  readonly pricingType: PricingType | false;
}): boolean {
  return (
    values.saleLineId === null &&
    values.partnerId !== null &&
    values.pricingType === 'employee_rate'
  );
}

/**
 * `_compute_sale_line_id` (:176-182): the searched sale line, else the first
 * sale line of the employee mappings.
 */
export function selectProjectSaleLineId(values: {
  readonly searchedSaleLineId: bigint | null;
  readonly mappingSaleLineIds: readonly bigint[];
}): bigint | null {
  return values.searchedSaleLineId ?? values.mappingSaleLineIds[0] ?? null;
}

/** `write` (:204-209): clearing allow_billable clears the task timesheet sale lines. */
export function shouldClearTaskTimesheetSoLine(values: {
  readonly allowBillableInValues: boolean;
  readonly allowBillableValue: boolean;
}): boolean {
  return values.allowBillableInValues && !values.allowBillableValue;
}

export interface TimesheetSaleLineRef {
  readonly id: bigint;
  readonly projectId: bigint | null;
  readonly taskId: bigint | null;
  readonly taskSaleLineId: bigint | null;
  readonly employeeId: bigint | null;
  readonly isSoLineEdited: boolean;
  readonly isUpdatable: boolean;
  readonly soLineId: bigint | null;
}

export interface ProjectMappingRef {
  readonly projectId: bigint;
  readonly employeeId: bigint | null;
  readonly saleLineId: bigint | null;
}

/**
 * The read group of `_update_timesheets_sale_line_id` (:216-225): timesheets of
 * billable projects with a timesheet project, whose task has no sale line or a
 * task sale line, and which were not manually edited.
 */
export function selectTimesheetsForSaleLineUpdate(
  timesheets: readonly TimesheetSaleLineRef[],
  billableProjectIds: readonly bigint[],
): TimesheetSaleLineRef[] {
  return timesheets.filter(
    (timesheet) =>
      timesheet.projectId !== null &&
      billableProjectIds.includes(timesheet.projectId) &&
      (timesheet.taskId === null || timesheet.taskSaleLineId !== null) &&
      !timesheet.isSoLineEdited,
  );
}

export interface TimesheetSaleLineAssignment {
  readonly timesheetId: bigint;
  readonly saleLineId: bigint | null;
}

/**
 * `_update_timesheets_sale_line_id` (:226-234): for each mapping in order, the
 * updatable timesheets of its employee whose sale line differs are reassigned.
 * Projects must be billable and allow timesheets; the caller filters those.
 */
export function planTimesheetSaleLineAssignments(values: {
  readonly projectIds: readonly bigint[];
  readonly mappings: readonly ProjectMappingRef[];
  readonly timesheets: readonly TimesheetSaleLineRef[];
}): TimesheetSaleLineAssignment[] {
  const candidates = selectTimesheetsForSaleLineUpdate(values.timesheets, values.projectIds);
  const assignments: TimesheetSaleLineAssignment[] = [];
  for (const mapping of values.mappings) {
    for (const timesheet of candidates) {
      if (
        timesheet.projectId === mapping.projectId &&
        timesheet.employeeId === mapping.employeeId &&
        timesheet.isUpdatable &&
        timesheet.soLineId !== mapping.saleLineId
      ) {
        assignments.push({ timesheetId: timesheet.id, saleLineId: mapping.saleLineId });
      }
    }
  }
  return assignments;
}
