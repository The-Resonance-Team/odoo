// Pure port of Odoo 20 project_purchase purchase.report extension.
// Source: odoo-old/addons/project_purchase/report/purchase_report.py
// (pinned 67611077d3ee)
//   project_id field :9
//   _select_list     :11-14
//   _groupby_list    :16-19
// The SQL table and the report query stay in the caller: the base column
// lists and the project column expressions are inputs.

/** The `project_id` field metadata (:9); the SQL view storage is out of scope. */
export const PURCHASE_REPORT_PROJECT_FIELD = {
  name: 'project_id',
  comodel: 'project.project',
  string: 'Project',
  readonly: true,
} as const;

/**
 * `_select_list` (:11-14) and `_groupby_list` (:16-19): both append one
 * project expression to the parent list. For the select list the caller
 * passes `table.order_id.project_id`; for the groupby list,
 * `table.order_id.project_id.id`.
 */
export function withProjectColumn<T>(columns: readonly T[], projectColumn: T): T[] {
  return [...columns, projectColumn];
}
