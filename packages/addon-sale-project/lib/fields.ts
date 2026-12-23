// Field lists and selection data ported from Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project (pinned 67611077d3ee)
//   models/product_template.py        :22-47, :91-97, :147-151
//   models/account_analytic_line.py   :5-16, :26-40
//   models/project_task.py            :45-47
//   models/project_task_recurrence.py :9-11
//   models/project_milestone.py       :52-54
//   report/sale_report.py             :9-11
//   report/project_report.py          :10-17
// These are the data half of the port: the functions that consume them live in
// the other lib modules.

/** Service tracking values the addon adds to product.template (:22-31). */
export const SALE_PROJECT_SERVICE_TRACKINGS = [
  'task_global_project',
  'task_in_project',
  'project_only',
] as const;

export type SaleProjectServiceTracking = (typeof SALE_PROJECT_SERVICE_TRACKINGS)[number];

/** `_get_saleable_tracking_types` appends these to the base list (:147-151). */
export const SALEABLE_SERVICE_TRACKING_TYPES: readonly string[] = [
  ...SALE_PROJECT_SERVICE_TRACKINGS,
];

/**
 * `_get_service_to_general_map` (product_template.py:91-97): service policy ->
 * (invoice policy, service type).
 */
export const SERVICE_TO_GENERAL_MAP: Readonly<Record<string, readonly [string, string]>> = {
  ordered_prepaid: ['order', 'manual'],
  delivered_milestones: ['delivery', 'milestones'],
  delivered_manual: ['delivery', 'manual'],
};

/** A billable type row: declaration sequence plus selection value (:26-40). */
export interface BillableTypeEntry {
  readonly sequence: number;
  readonly value: string;
}

/** `_get_billable_types` (account_analytic_line.py:26-40), labels omitted. */
export const BILLABLE_TYPES: readonly BillableTypeEntry[] = [
  { sequence: 10, value: '01_revenues_fixed' },
  { sequence: 20, value: '10_service_revenues' },
  { sequence: 30, value: '05_revenues_milestones' },
  { sequence: 40, value: '07_revenues_manual' },
  { sequence: 70, value: '19_materials' },
  { sequence: 90, value: '11_other_revenues' },
  { sequence: 180, value: '12_vendor_bill' },
  { sequence: 200, value: '30_other_costs' },
];

/** `REVENUE_BILLABLE_TYPES` (account_analytic_line.py:5-13). */
export const REVENUE_BILLABLE_TYPES: readonly string[] = [
  '01_revenues_fixed',
  '10_service_revenues',
  '05_revenues_milestones',
  '07_revenues_manual',
  '19_materials',
  '11_other_revenues',
];

/** `TASK_PORTAL_READABLE_FIELDS` additions (project_task.py:45-47). */
export const TASK_PORTAL_READABLE_FIELDS: readonly string[] = [
  'allow_billable',
  'sale_order_id',
  'sale_line_id',
  'display_sale_order_button',
  'sale_order_state',
];

/** `_get_recurring_fields_to_copy` addition (project_task_recurrence.py:9-11). */
export const RECURRING_FIELDS_TO_COPY_EXTRA: readonly string[] = ['sale_line_id'];

/** `_get_fields_to_export` additions (project_milestone.py:52-54). */
export const MILESTONE_FIELDS_TO_EXPORT_EXTRA: readonly string[] = [
  'allow_billable',
  'quantity_percentage',
  'sale_line_display_name',
];

/** `_select_dict` addition (sale_report.py:11-12). */
export const SALE_REPORT_PROJECT_SELECT: Readonly<Record<string, string>> = {
  project_id: 'order_id.project_id',
};

/** `_select` / `_group_by` additions (project_report.py:13-17). */
export const PROJECT_REPORT_SELECT_EXTRA = 't.sale_line_id as sale_line_id, t.sale_order_id';
export const PROJECT_REPORT_GROUP_BY_EXTRA = 't.sale_line_id, t.sale_order_id';
