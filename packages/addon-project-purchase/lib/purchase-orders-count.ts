// Pure port of Odoo 20 project_purchase purchase_orders_count.
// Source: odoo-old/addons/project_purchase/models/project_project.py
// (pinned 67611077d3ee)
//   purchase_orders_count field    :7
//   _compute_purchase_orders_count :9-37
// The two _read_group calls are SQL over purchase.order and
// purchase.order.line; the caller passes their rows. The analytic_distribution
// groupby splits each key into account ids
// (analytic/models/analytic_mixin.py:135-170), so line counts arrive per
// account.

/** One project being computed with its analytic account link. */
export interface ProjectAccountLink {
  readonly id: bigint;
  /** `project.account_id.id`; null when the project has no analytic account. */
  readonly accountId: bigint | null;
}

/** One `purchase.order` read_group row (:10-19). */
export interface PurchaseOrdersByProject {
  readonly projectId: bigint;
  /** `id:array_agg` of the project's purchase orders that have a line. */
  readonly orderIds: readonly bigint[];
}

/** One `purchase.order.line` read_group row (:20-29). */
export interface PurchaseOrderLinesByAccount {
  readonly accountId: bigint;
  /** `__count` of order lines grouped by the account ids in their distribution. */
  readonly count: number;
}

export interface PurchaseOrdersCountInput {
  /** The projects being computed (`self`). */
  readonly projects: readonly ProjectAccountLink[];
  /** The `purchase.order` read_group rows (:10-19). */
  readonly ordersByProject: readonly PurchaseOrdersByProject[];
  /**
   * The `purchase.order.line` read_group rows (:20-29), already restricted to
   * orders outside `ordersByProject`.
   */
  readonly linesByAccount: readonly PurchaseOrderLinesByAccount[];
}

/** The `purchase_orders_count` field metadata (:7) that is not storage. */
export const PURCHASE_ORDERS_COUNT_FIELD = {
  name: 'purchase_orders_count',
  string: '# Purchase Orders',
  groups: 'purchase.group_purchase_user',
  exportStringTranslation: false,
} as const;

/**
 * `_compute_purchase_orders_count` (:9-37): a project without an analytic
 * account counts its linked orders; a project with one counts the orders
 * linked to it plus the lines mentioning the account that belong to no
 * already-counted order. Two projects sharing one analytic account collapse
 * to one dict key in Odoo (:35, the last row wins); the port keeps that, so
 * the shared account's order count is the last `ordersByProject` row's.
 */
export function computePurchaseOrdersCounts(
  input: PurchaseOrdersCountInput,
): ReadonlyMap<bigint, number> {
  const projectById = new Map(input.projects.map((project) => [project.id, project]));
  const orderIdsByProject = new Map(
    input.ordersByProject.map((row): [bigint, readonly bigint[]] => [row.projectId, row.orderIds]),
  );
  // :35: {project.account_id.id: len(orders) for project, orders in ...}
  const ordersByAccount = new Map<bigint, number>();
  for (const row of input.ordersByProject) {
    const accountId = projectById.get(row.projectId)?.accountId;
    if (accountId != null) {
      ordersByAccount.set(accountId, row.orderIds.length);
    }
  }
  const linesByAccount = new Map(
    input.linesByAccount.map((row): [bigint, number] => [row.accountId, row.count]),
  );
  const counts = new Map<bigint, number>();
  for (const project of input.projects) {
    if (project.accountId == null) {
      // :31-33: projects without an account count their linked orders.
      counts.set(project.id, orderIdsByProject.get(project.id)?.length ?? 0);
    } else {
      // :36-37: linked orders plus lines of the account, per account id.
      counts.set(
        project.id,
        (ordersByAccount.get(project.accountId) ?? 0) +
          (linesByAccount.get(project.accountId) ?? 0),
      );
    }
  }
  return counts;
}
