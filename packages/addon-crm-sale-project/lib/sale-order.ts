// sale.order create extension
// (odoo-old/addons/crm_sale_project/models/sale_order.py:7-17).
//
// The create itself and the write are the caller's: this function decides which
// projects get the first sale order as their reinvoiced order.

/** The project fields the link plan reads. */
export interface ReinvoiceProject {
  readonly id: bigint;
  readonly reinvoicedSaleOrderId: bigint | null;
}

export interface SaleOrderProjectLinkInput {
  /** self.env.context.get('is_sale_order'). */
  readonly isSaleOrderContext: boolean;
  /** The created orders, in creation order; only the first one matters. */
  readonly saleOrderIds: readonly bigint[];
  /** self.env.user.has_group('project.group_project_user'). */
  readonly hasProjectUserGroup: boolean;
  /** first_so.opportunity_id.project_ids, in recordset order. */
  readonly opportunityProjectIds: readonly bigint[];
  readonly projects: readonly ReinvoiceProject[];
}

export interface SaleOrderProjectLink {
  readonly projectIds: readonly bigint[];
  readonly values: { readonly reinvoicedSaleOrderId: bigint };
}

/**
 * sale_order.create (:7-17): only in the `is_sale_order` context, with at
 * least one created order and a project user (:10). The opportunity's projects
 * without a reinvoiced order (:12) are written the first order's id (:14-16).
 * The filtered recordset keeps project_ids order. Returns null when nothing is
 * written.
 */
export function planSaleOrderProjectLink(
  input: SaleOrderProjectLinkInput,
): SaleOrderProjectLink | null {
  const firstSaleOrderId = input.saleOrderIds[0];
  if (!input.isSaleOrderContext || firstSaleOrderId === undefined || !input.hasProjectUserGroup) {
    return null;
  }
  const projectById = new Map(input.projects.map((project) => [project.id, project]));
  const projectIds = input.opportunityProjectIds.filter(
    (projectId) => projectById.get(projectId)?.reinvoicedSaleOrderId === null,
  );
  if (projectIds.length === 0) {
    return null;
  }
  return { projectIds, values: { reinvoicedSaleOrderId: firstSaleOrderId } };
}
