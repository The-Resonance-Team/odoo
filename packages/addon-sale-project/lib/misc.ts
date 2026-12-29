// Pure remaining decisions of Odoo 20 sale_project: stage rating, recurrence
// fields, template lines, reports, the list renderer and the create wizard.
// Source: odoo-old/addons/sale_project
//   models/project_task_type.py        :7-17
//   models/project_task_recurrence.py  :9-11
//   models/sale_order_template_line.py :10-17
//   report/sale_report.py             :9-12
//   report/project_report.py          :10-17
//   static/src/views/project_task_list/project_task_list_sale_line.js :5-13
//   wizard/project_template_create_wizard.py :13-61
// Browser services and view rendering stay in the caller.

/** `_compute_show_rating_active` (project_task_type.py:9-12): any billable project. */
export function computeShowRatingActive(projectAllowBillables: readonly boolean[]): boolean {
  return projectAllowBillables.some(Boolean);
}

/**
 * `_onchange_project_ids` (project_task_type.py:14-17): without a billable
 * project the stage stops requesting a rating. Odoo only writes False, so an
 * already true value on a billable stage is kept.
 */
export function onchangeProjectIds(
  projectAllowBillables: readonly boolean[],
  ratingActive: boolean,
): boolean {
  return computeShowRatingActive(projectAllowBillables) ? ratingActive : false;
}

/** `_get_recurring_fields_to_copy` (project_task_recurrence.py:9-11). */
export function getRecurringFieldsToCopy(base: readonly string[]): string[] {
  return [...base, 'sale_line_id'];
}

export interface TemplateLineValues {
  readonly taskId?: bigint | false;
}

/**
 * `_prepare_order_line_values` (sale_order_template_line.py:10-17): when a
 * default task is in context and the product generates a task (or the line is
 * a section/note), the related task is not copied onto the sale line.
 */
export function prepareTemplateLineValues(
  hasDefaultTaskId: boolean,
  serviceTracking: string,
  displayType: string | false,
  values: TemplateLineValues,
): TemplateLineValues {
  if (
    hasDefaultTaskId &&
    (serviceTracking === 'task_in_project' ||
      serviceTracking === 'task_global_project' ||
      Boolean(displayType))
  ) {
    return { ...values, taskId: false };
  }
  return values;
}

/** `_select_dict` (sale_report.py:11-12): the report gains the order's project. */
export function getSaleReportSelectDict(
  base: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...base, project_id: 'order_id.project_id' };
}

/** `_select` (project_report.py:13-14). */
export function getProjectReportSelect(baseSql: string): string {
  return `${baseSql}, t.sale_line_id as sale_line_id, t.sale_order_id`;
}

/** `_group_by` (project_report.py:16-17). */
export function getProjectReportGroupBy(baseSql: string): string {
  return `${baseSql}, t.sale_line_id, t.sale_order_id`;
}

/**
 * `isFieldReadonly` (project_task_list_sale_line.js:5-13): the sale line is
 * readonly in a multi-edit list unless all selected tasks share a partner.
 */
export function isSaleLineReadonly(allSelectedTasksSamePartner: boolean): boolean {
  return !allSelectedTasksSamePartner;
}

export interface RoleUserCommand {
  readonly roleId: bigint;
  readonly userIds: readonly [];
}

/**
 * `_compute_role_to_users_ids` (wizard :13-26): one create command per role of
 * the template tasks, after a clear; without a template only the clear. The
 * commands are plain values for the caller to write.
 */
export function computeRoleToUsersCommands(templateRoleIds: readonly bigint[] | null): {
  readonly clear: true;
  readonly creates: readonly RoleUserCommand[];
} {
  if (templateRoleIds === null) {
    return { clear: true, creates: [] };
  }
  return {
    clear: true,
    creates: templateRoleIds.map((roleId) => ({ roleId, userIds: [] })),
  };
}

/** `_get_template_whitelist_fields` (wizard :44-48). */
export function getTemplateWhitelistFields(
  base: readonly string[],
  allowBillable: boolean,
): string[] {
  return allowBillable ? [...base, 'partner_id'] : [...base];
}

/**
 * `action_open_template_view` (wizard :50-61): when opened from a sale order
 * action, the partner and sale line defaults are forwarded to the context.
 */
export function getTemplateViewContext(
  context: Readonly<Record<string, unknown>>,
  fromSaleOrderAction: boolean,
  defaults: {
    readonly partnerId: unknown;
    readonly reinvoicedSaleOrderId: unknown;
    readonly saleLineId: unknown;
  },
): Readonly<Record<string, unknown>> {
  if (!fromSaleOrderAction) {
    return context;
  }
  return {
    ...context,
    default_partner_id: defaults.partnerId,
    default_reinvoiced_sale_order_id: defaults.reinvoicedSaleOrderId,
    default_sale_line_id: defaults.saleLineId,
  };
}

/** `onWillSaveRecord` (project_project_form_controller.js:10-20): a switch to non-billable asks the server. */
export function shouldCheckBillableProjects(changes: Readonly<Record<string, unknown>>): boolean {
  return 'allow_billable' in changes && changes.allow_billable === false;
}

/**
 * `onWillSaveRecord` (:22-35): when the project is linked to products or orders
 * the user must confirm; a cancelled dialog restores allow_billable.
 */
export function shouldRestoreAllowBillable(linkedProject: boolean, confirmed: boolean): boolean {
  return linkedProject && !confirmed;
}
