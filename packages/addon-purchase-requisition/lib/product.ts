// product.product._prepare_sellers
// (odoo-old/addons/purchase_requisition/models/product.py:14-22).

import type { OpaqueId } from '@odoo/pkg-tax';

export interface RequisitionSeller {
  /** purchase_requisition_id. */
  readonly purchaseRequisitionId: OpaqueId | null;
}

/**
 * With an order context that has a requisition field, keep only sellers
 * without an agreement or of that agreement; without such a context keep
 * every seller. `requisitionId` undefined means no order context, null an
 * empty requisition_id.
 */
export function filterSellersForRequisition<T extends RequisitionSeller>(
  sellers: readonly T[],
  requisitionId: OpaqueId | null | undefined,
): readonly T[] {
  if (requisitionId === undefined) return sellers;
  return sellers.filter(
    (seller) =>
      seller.purchaseRequisitionId == null || seller.purchaseRequisitionId === requisitionId,
  );
}
