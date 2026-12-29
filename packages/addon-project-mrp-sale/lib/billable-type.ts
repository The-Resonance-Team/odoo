// Pure port of Odoo 20 project_mrp_sale analytic-line billable typing.
// Source: odoo-old/addons/project_mrp_sale/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _get_billable_types :8-9
//   _set_billable_cost  :11-14
//
// The super (sale_project.account_analytic_line._get_billable_types /
// _set_billable_cost) is the caller's: this module carries only the
// manufacturing-order delta the bridge adds. The ORM recordset filtering and
// writes stay in the caller.

export interface BillableTypeEntry {
  /** Sort key that orders billable types in reports. */
  readonly sequence: number;
  /** Selection value stored on the analytic line. */
  readonly key: string;
  /** Human label (Odoo translates it; the source label is English). */
  readonly label: string;
}

/** The analytic line category used by manufacturing-order cost lines. */
export const MANUFACTURING_ORDER_ANALYTIC_CATEGORY = 'manufacturing_order';

/** The billable type value the bridge assigns to manufacturing-order costs. */
export const MANUFACTURING_ORDER_BILLABLE_TYPE = '14_manufacturing_order';

/**
 * The billable type entry appended by _get_billable_types (:8-9):
 * (160, '14_manufacturing_order', _('Manufacturing Orders')).
 */
export const MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY: BillableTypeEntry = {
  sequence: 160,
  key: MANUFACTURING_ORDER_BILLABLE_TYPE,
  label: 'Manufacturing Orders',
};

/**
 * _get_billable_types (account_analytic_line.py:8-9): the super billable
 * types extended with the manufacturing-order entry. Returns a new array;
 * the input is not mutated.
 */
export function extendBillableTypesWithManufacturingOrder(
  entries: readonly BillableTypeEntry[],
): BillableTypeEntry[] {
  return [...entries, MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY];
}

export interface AnalyticCostLine {
  readonly category: string;
}

/**
 * The manufacturing-order branch of _set_billable_cost (:11-14): a cost line
 * whose category is 'manufacturing_order' is classified as a manufacturing
 * order; any other category is not handled by this bridge and must fall back
 * to the super (sale_project) cost classification.
 */
export function manufacturingOrderBillableTypeForCategory(category: string): string | null {
  return category === MANUFACTURING_ORDER_ANALYTIC_CATEGORY
    ? MANUFACTURING_ORDER_BILLABLE_TYPE
    : null;
}

/**
 * _set_billable_cost (account_analytic_line.py:11-14): split cost lines into
 * the manufacturing-order lines this bridge owns and the remaining lines that
 * must be delegated to super. Preserves the original order within each group.
 */
export function partitionManufacturingOrderCostLines<T extends AnalyticCostLine>(
  lines: readonly T[],
): { readonly manufacturingOrderLines: T[]; readonly otherLines: T[] } {
  const manufacturingOrderLines: T[] = [];
  const otherLines: T[] = [];
  for (const line of lines) {
    if (line.category === MANUFACTURING_ORDER_ANALYTIC_CATEGORY) {
      manufacturingOrderLines.push(line);
    } else {
      otherLines.push(line);
    }
  }
  return { manufacturingOrderLines, otherLines };
}
