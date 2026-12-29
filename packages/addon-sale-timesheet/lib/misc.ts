// Pure ports of the remaining sale_timesheet decisions.
// Source: odoo-old/addons/sale_timesheet/ (pinned 67611077d3ee)
//   static/src/components/so_line_field/so_line_field.js :18-29
//   __init__.py _sale_timesheet_post_init :24-43
//   models/hr_employee.py default_get :8-14
//   models/hr_employee_departure.py _get_future_timesheets :8-12

/**
 * The so_line_field widget update: setting a different sale line on a
 * timesheet that was not manually edited flags the manual edition.
 */
export function shouldMarkSoLineEdited(values: {
  readonly isSoLineEdited: boolean;
  readonly oldSoLineId: bigint | null;
  readonly newSoLineId: bigint | null;
}): boolean {
  return !values.isSoLineEdited && values.oldSoLineId !== values.newSoLineId;
}

/** `_sale_timesheet_post_init`: the products converted to timesheet services. */
export function selectPostInitProducts(values: {
  readonly type: string;
  readonly serviceTracking: string | null;
  readonly invoicePolicy: string | null;
  readonly serviceType: string | null;
}): boolean {
  return (
    values.type === 'service' &&
    (values.serviceTracking === 'no' ||
      values.serviceTracking === 'task_global_project' ||
      values.serviceTracking === 'task_in_project' ||
      values.serviceTracking === 'project_only') &&
    values.invoicePolicy === 'order' &&
    values.serviceType === 'manual'
  );
}

/** `_sale_timesheet_post_init`: the timesheets whose billable type is recomputed. */
export function selectPostInitTimesheets(values: {
  readonly billableType: string | null;
  readonly hasProject: boolean;
}): boolean {
  return (
    (values.billableType === '30_other_costs' || values.billableType === '11_other_revenues') &&
    values.hasProject
  );
}

/** `hr.employee.default_get`: the company of a project employee mapping context. */
export function getEmployeeDefaultCompanyId(values: {
  readonly contextProjectCompanyId: bigint | null;
  readonly resultCompanyId: bigint | null;
}): bigint | null {
  return values.contextProjectCompanyId ?? values.resultCompanyId;
}

/** `hr.employee.departure._get_future_timesheets`: keep only not-posted invoices. */
export function selectFutureTimesheetsForDeparture<
  T extends { readonly reinvoiceMoveState: string | null },
>(timesheets: readonly T[]): T[] {
  return timesheets.filter((timesheet) => timesheet.reinvoiceMoveState !== 'posted');
}
