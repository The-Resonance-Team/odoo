// Pure ports of the sale_timesheet billing decisions on timesheets.
// Source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _compute_project_billable_type :50-71
//   _compute_category_report      :73-79
//   _is_readonly                  :113-115
//   _is_not_billed                :117-119
//   _restricted_fields_when_invoiced :124-125
//   _get_invoiced_line_write_error :127-130
//   _get_invoiced_line_delete_error :132-135
//   write                         :137-143
//   _get_timesheets_to_merge      :225-227
//   _is_updatable_timesheet       :268-269
// Recordsets, the ORM and translations stay with the caller.

export type BillingType = 'not_billable' | 'manually';
export type ServiceType = 'timesheet' | 'milestones' | 'manual' | 'none' | string;
export type InvoicePolicy = 'delivery' | 'order' | string;
export type ProductType = 'service' | 'consu' | 'product' | string;

export interface ProjectBillableTypeInput {
  readonly hasProject: boolean;
  readonly soLineId: bigint | null;
  readonly projectBillingType: BillingType;
  readonly soLineProductType: ProductType | null;
  readonly soLineInvoicePolicy: InvoicePolicy | null;
  readonly soLineServiceType: ServiceType | null;
}

/**
 * `_compute_project_billable_type` (:50-71): a timesheet on a project gets a
 * sale_timesheet billable type; lines without a project return `undefined`
 * and keep the sale_project base compute.
 *
 * - no sale line: non-billable, or manual when the project is billed manually;
 * - service on delivered quantity: time, milestones, manual, else fixed;
 * - service on ordered quantity: fixed;
 * - any other product type: Odoo's False (no billable type).
 */
export function computeProjectBillableType(
  input: ProjectBillableTypeInput,
): string | null | undefined {
  if (!input.hasProject) {
    return undefined;
  }
  if (input.soLineId === null) {
    return input.projectBillingType === 'manually' ? '08_billable_manual' : '09_non_billable';
  }
  if (input.soLineProductType !== 'service') {
    return null;
  }
  if (input.soLineInvoicePolicy === 'delivery') {
    if (input.soLineServiceType === 'timesheet') {
      return '04_billable_time';
    }
    if (input.soLineServiceType === 'milestones') {
      return '06_billable_milestones';
    }
    if (input.soLineServiceType === 'manual') {
      return '08_billable_manual';
    }
    return '02_billable_fixed';
  }
  if (input.soLineInvoicePolicy === 'order') {
    return '02_billable_fixed';
  }
  return null;
}

/** `_compute_category_report` (:73-79): a timesheet on a project is a cost. */
export function computeCategoryReport(
  hasProject: boolean,
  baseCategory: string | null,
): string | null {
  return hasProject ? 'costs' : baseCategory;
}

export interface ReinvoiceMoveRef {
  readonly state: string | null;
  readonly paymentState: string | null;
}

/**
 * `_is_not_billed` (:117-119): no invoice, or a cancelled one that is not an
 * imported legacy invoice.
 */
export function isNotBilled(reinvoiceMove: ReinvoiceMoveRef | null): boolean {
  return (
    reinvoiceMove === null ||
    (reinvoiceMove.state === 'cancel' && reinvoiceMove.paymentState !== 'invoicing_legacy')
  );
}

/** `_is_readonly` (:113-115): the base decision, or an already billed line. */
export function isReadonlyTimesheet(values: {
  readonly baseIsReadonly: boolean;
  readonly isNotBilled: boolean;
}): boolean {
  return values.baseIsReadonly || !values.isNotBilled;
}

/** `_is_updatable_timesheet` (:268-269): the base decision and not yet billed. */
export function isUpdatableTimesheet(values: {
  readonly baseIsUpdatable: boolean;
  readonly isNotBilled: boolean;
}): boolean {
  return values.baseIsUpdatable && values.isNotBilled;
}

/**
 * `_restricted_fields_when_invoiced` (:124-125): the base fields plus the
 * employee, project and task of a timesheet.
 */
export function getRestrictedFieldsWhenInvoiced(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'employee_id', 'project_id', 'task_id'];
}

export const TIMESHEET_WRITE_ERROR = 'You cannot modify timsheets that are already invoiced.';
export const TIMESHEET_DELETE_ERROR = 'You cannot remove timsheets that are already invoiced.';

/** `_get_invoiced_line_write_error` (:127-130): the timesheet message or the base one. */
export function getInvoicedLineWriteError(values: {
  readonly hasProject: boolean;
  readonly baseError: string;
}): string {
  return values.hasProject ? TIMESHEET_WRITE_ERROR : values.baseError;
}

/** `_get_invoiced_line_delete_error` (:132-135): any timesheet in the set triggers it. */
export function getInvoicedLineDeleteError(values: {
  readonly hasAnyProject: boolean;
  readonly baseError: string;
}): string {
  return values.hasAnyProject ? TIMESHEET_DELETE_ERROR : values.baseError;
}

/**
 * `write` (:137-143): setting a project that does not allow billing clears
 * the manual edition flag. Returns the value to write, if any.
 */
export function isSoLineEditedWriteValue(values: {
  readonly hasProject: boolean;
  readonly projectAllowBillable: boolean;
}): false | undefined {
  return values.hasProject && !values.projectAllowBillable ? false : undefined;
}

/** `_get_timesheets_to_merge` (:225-227): keep lines not linked to a posted invoice. */
export function getTimesheetsToMerge<T extends { readonly reinvoiceMoveState: string | null }>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => line.reinvoiceMoveState !== 'posted');
}
