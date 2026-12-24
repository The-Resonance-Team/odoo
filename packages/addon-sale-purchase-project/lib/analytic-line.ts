// Pure port of Odoo 20 sale_purchase_project account.analytic.line extensions.
// Source: odoo-old/addons/sale_purchase_project/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _get_billable_types            :7-8
//   _compute_project_billable_type :10-12
//   _set_billable_cost             :14-17
// Base behavior is inherited from sale_project/models/account_analytic_line.py
// (:5-12, :42-43, :46-70, :75-79, :85-90) and is included as pure helpers where
// the bridge's decision needs its result. Field definitions, @api.depends
// wiring, translations and the ORM recordset filtering stay with the caller.

/** One entry of the (sequence, value, label) billable-type selection. */
export interface BillableType {
  readonly sequence: number;
  readonly value: string;
  readonly label: string;
}

/** The English label of self.env._('Purchase Orders') (:8). */
export const PURCHASE_ORDER_BILLABLE_TYPE: BillableType = {
  sequence: 150,
  value: '20_purchase_order',
  label: 'Purchase Orders',
};

/** Billable types classified as revenue by sale_project's category_report. */
export const REVENUE_BILLABLE_TYPES: readonly string[] = [
  '01_revenues_fixed',
  '10_service_revenues',
  '05_revenues_milestones',
  '07_revenues_manual',
  '19_materials',
  '11_other_revenues',
];

/**
 * _get_billable_types (:7-8): append the purchase-order billable type after
 * super()'s list, at sequence 150 (between timesheet costs and vendor bills).
 */
export function appendPurchaseOrderBillableType(
  baseTypes: readonly BillableType[],
): BillableType[] {
  return [...baseTypes, { ...PURCHASE_ORDER_BILLABLE_TYPE }];
}

/**
 * The selection values built from _get_billable_types
 * (sale_project/models/account_analytic_line.py:42-43): sorted by the tuple's
 * sequence, then value and label as Python tuple sorting does.
 */
export function selectionBillableType(
  types: readonly BillableType[],
): Array<readonly [string, string]> {
  return [...types]
    .sort((left, right) => {
      if (left.sequence !== right.sequence) return left.sequence - right.sequence;
      if (left.value !== right.value) return left.value < right.value ? -1 : 1;
      if (left.label !== right.label) return left.label < right.label ? -1 : 1;
      return 0;
    })
    .map((entry) => [entry.value, entry.label]);
}

/** Fields used by the _set_billable_cost predicate (:15). */
export interface AnalyticLineBillableCost {
  /** account.analytic.line category ('vendor_bill' for a vendor bill line). */
  readonly category: string;
  /** bool(move_line_id.purchase_line_id): the bill line came from a PO line. */
  readonly hasPurchaseLine: boolean;
}

/** Fields used by _compute_project_billable_type (:10-12) and its base (:46-70). */
export interface ProjectBillableTypeLine extends AnalyticLineBillableCost {
  readonly amount: number;
  readonly unitAmount: number;
}

/**
 * The filter predicate of _set_billable_cost (:15): a vendor-bill analytic
 * line whose account.move.line points to a purchase.order.line.
 */
export function matchesPurchaseOrderBillableLine(line: AnalyticLineBillableCost): boolean {
  return line.category === 'vendor_bill' && line.hasPurchaseLine;
}

/**
 * Base _set_billable_cost (sale_project/models/account_analytic_line.py:75-79):
 * '12_vendor_bill' for any vendor bill, '30_other_costs' otherwise.
 */
function baseBillableCost(category: string): string {
  return category === 'vendor_bill' ? '12_vendor_bill' : '30_other_costs';
}

/**
 * _set_billable_cost (:14-17): purchase-order vendor-bill lines get
 * '20_purchase_order'; every other line keeps the result of super().
 * baseCost is what super()._set_billable_cost() assigned.
 */
export function resolveBillableCost(line: AnalyticLineBillableCost, baseCost: string): string {
  return matchesPurchaseOrderBillableLine(line) ? PURCHASE_ORDER_BILLABLE_TYPE.value : baseCost;
}

/**
 * _compute_project_billable_type (:10-12) with the inherited amount gate
 * (sale_project/models/account_analytic_line.py:46-70): only a line with
 * negative amount or unit_amount reaches _set_billable_cost; a non-negative
 * line takes resolveRevenueType() (the base's product-derived invoice type,
 * which this bridge does not change). The @api.depends on
 * move_line_id.purchase_line_id is ORM plumbing and stays with the caller.
 */
export function computeProjectBillableType(
  line: ProjectBillableTypeLine,
  resolveRevenueType: () => string,
): string {
  if (line.amount >= 0 && line.unitAmount >= 0) {
    return resolveRevenueType();
  }
  return resolveBillableCost(line, baseBillableCost(line.category));
}

/**
 * _compute_category_report (sale_project/models/account_analytic_line.py:85-90):
 * '20_purchase_order' is not a revenue type, so a PO vendor bill reports as
 * 'costs'. Included to express the Odoo test's second assertion.
 */
export function computeCategoryReport(billableType: string): 'revenues' | 'costs' {
  return REVENUE_BILLABLE_TYPES.includes(billableType) ? 'revenues' : 'costs';
}
