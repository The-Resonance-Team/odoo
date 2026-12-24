// Pure port of Odoo 20 sale_project_stock account.analytic.line extensions.
// Source: odoo-old/addons/sale_project_stock/models/account_analytic_line.py
// (pinned 67611077d3ee):
//   _get_billable_types      :9-13
//   _compute_category_report :15-19
//   _set_billable_cost       :21-24
//   _get_invoice_type        :26-29
// The super chain (sale_project, sale_timesheet) is caller-owned; only the
// billable types and category/cost/invoice-type decisions of this addon are
// ported here. Translated labels are caller inputs.

/** (sequence, value, label) as in sale_project._get_billable_types. */
export type BillableTypeEntry = readonly [sequence: number, value: string, label: string];

export const PICKING_REVENUE_BILLABLE_TYPE = '15_picking_entry_positive';
export const PICKING_COST_BILLABLE_TYPE = '16_picking_entry_negative';
export const PICKING_ANALYTIC_CATEGORY = 'picking_entry';

/** English source labels of account_analytic_line.py:11,13. */
export const PICKING_BILLABLE_TYPES: readonly BillableTypeEntry[] = [
  [80, PICKING_REVENUE_BILLABLE_TYPE, 'Inventory Transfers (Revenue)'],
  [190, PICKING_COST_BILLABLE_TYPE, 'Inventory Transfers (Costs)'],
];

/** REVENUE_BILLABLE_TYPES of sale_project/models/account_analytic_line.py:4-11. */
export const BASE_REVENUE_BILLABLE_TYPES: readonly string[] = [
  '01_revenues_fixed',
  '10_service_revenues',
  '05_revenues_milestones',
  '07_revenues_manual',
  '19_materials',
  '11_other_revenues',
];

/**
 * _get_billable_types (:9-13): the two inventory-transfer entries appended to
 * super's selection, in sequence order. sale_project._selection_billable_type
 * sorts by sequence; a caller that needs the selection applies that sort.
 */
export function appendPickingBillableTypes(
  superBillableTypes: readonly BillableTypeEntry[],
  labels: { readonly revenue?: string; readonly cost?: string } = {},
): BillableTypeEntry[] {
  return [
    ...superBillableTypes,
    [80, PICKING_REVENUE_BILLABLE_TYPE, labels.revenue ?? 'Inventory Transfers (Revenue)'],
    [190, PICKING_COST_BILLABLE_TYPE, labels.cost ?? 'Inventory Transfers (Costs)'],
  ];
}

/**
 * _compute_category_report (:15-19) with the sale_project super compute
 * (REVENUE_BILLABLE_TYPES): picking revenue entries report 'revenues', all
 * other billable types follow the base revenue list. The sale_timesheet
 * override that forces 'costs' for project timesheets stays with the caller
 * (pass an empty or narrowed base list to mirror it).
 */
export function computeCategoryReport(
  billableType: string | false | null,
  baseRevenueTypes: readonly string[] = BASE_REVENUE_BILLABLE_TYPES,
): 'revenues' | 'costs' {
  if (billableType === PICKING_REVENUE_BILLABLE_TYPE) return 'revenues';
  return typeof billableType === 'string' && baseRevenueTypes.includes(billableType)
    ? 'revenues'
    : 'costs';
}

/**
 * _set_billable_cost (:21-24) with its sale_project super
 * (account_analytic_line.py:75-79): picking entries get the negative
 * inventory-transfer type; other categories keep Odoo's vendor-bill or
 * other-costs selection.
 */
export function selectBillableCost(category: string | false | null): string {
  if (category === PICKING_ANALYTIC_CATEGORY) return PICKING_COST_BILLABLE_TYPE;
  return category === 'vendor_bill' ? '12_vendor_bill' : '30_other_costs';
}

/** _get_invoice_type (:26-29): a picking entry is always a picking revenue. */
export function selectInvoiceType(
  category: string | false | null,
  superInvoiceType: string,
): string {
  return category === PICKING_ANALYTIC_CATEGORY ? PICKING_REVENUE_BILLABLE_TYPE : superInvoiceType;
}
