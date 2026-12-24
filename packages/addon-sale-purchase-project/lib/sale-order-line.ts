// Pure port of Odoo 20 sale_purchase_project sale.order.line extensions.
// Source: odoo-old/addons/sale_purchase_project/models/sale_order_line.py
// (pinned 67611077d3ee)
//   _purchase_service_prepare_line_values  :9-14
//   _purchase_service_prepare_order_values :16-20
// The super() calls are addon-sale-purchase's base value builders; their ORM
// searches, record values and the _get_analytic_distribution plan lookup stay
// with the caller.

/** Analytic distribution map: string analytic account id -> percentage. */
export type AnalyticDistribution = Readonly<Record<string, number>>;

function isNonEmptyDistribution(distribution: AnalyticDistribution | null | undefined): boolean {
  return distribution != null && Object.keys(distribution).length > 0;
}

export interface PurchaseLineAnalyticDistributionInput {
  /** The dict returned by super()._purchase_service_prepare_line_values(). */
  readonly purchaseLineValues: Readonly<Record<string, unknown>>;
  /** sol.analytic_distribution; empty or null when unset. */
  readonly lineAnalyticDistribution?: AnalyticDistribution | null;
  /** sol.order_id.project_id._get_analytic_distribution(): {} when no accounts. */
  readonly projectAnalyticDistribution?: AnalyticDistribution | null;
}

/**
 * _purchase_service_prepare_line_values (:9-14): when the SO line has no
 * analytic distribution of its own, fall back to the project's distribution.
 * A distribution already on the SO line takes precedence (the base port sets
 * it, so this helper never overwrites it). Both inputs are Python-truthy only
 * when non-empty, so {} is treated as unset.
 */
export function applyProjectAnalyticDistribution(
  input: PurchaseLineAnalyticDistributionInput,
): Record<string, unknown> {
  const { purchaseLineValues, lineAnalyticDistribution, projectAnalyticDistribution } = input;
  if (
    !isNonEmptyDistribution(lineAnalyticDistribution) &&
    isNonEmptyDistribution(projectAnalyticDistribution)
  ) {
    return {
      ...purchaseLineValues,
      analytic_distribution: { ...projectAnalyticDistribution },
    };
  }
  return { ...purchaseLineValues };
}

export interface PurchaseOrderProjectInput {
  /** The dict returned by super()._purchase_service_prepare_order_values(). */
  readonly orderValues: Readonly<Record<string, unknown>>;
  /** sol.order_id.project_id.id; null when the order has no project. */
  readonly projectId: bigint | null;
}

/**
 * _purchase_service_prepare_order_values (:16-20): add the sale order's
 * project to the generated purchase order values. Odoo's empty many2one id is
 * False, so null is returned as false.
 */
export function applyProjectToPurchaseOrderValues(
  input: PurchaseOrderProjectInput,
): Record<string, unknown> {
  return {
    ...input.orderValues,
    project_id: input.projectId ?? false,
  };
}
