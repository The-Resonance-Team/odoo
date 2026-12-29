// repair.order extensions (odoo-old/addons/purchase_repair/models/repair_order.py):
//   _compute_purchase_count      :12-15
//   _get_purchase_orders         :17-19
//   action_view_purchase_orders  :21-35
//
// ORM recordset traversal and actions stay in the caller; these functions
// decide the purchase-order ids and the action shape.

import type { ActionPlanRecord } from './action';

export interface RepairPurchaseSources {
  /** order_id of each purchase line reached through move_ids.created_purchase_line_ids. */
  readonly moveCreatedPurchaseLineOrderIds: readonly (bigint | null)[];
  /** purchase order id of each reference reached through reference_ids.purchase_ids. */
  readonly referencePurchaseIds: readonly (bigint | null)[];
}

/**
 * _get_purchase_orders: the unique purchase orders behind a repair order,
 * unioning move-created purchase lines and reference purchases (a recordset
 * union, so order is preserved and duplicates are removed).
 */
export function collectPurchaseOrderIds(sources: RepairPurchaseSources): bigint[] {
  const purchaseOrderIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const purchaseId of [
    ...sources.moveCreatedPurchaseLineOrderIds,
    ...sources.referencePurchaseIds,
  ]) {
    if (purchaseId !== null && !seen.has(purchaseId)) {
      seen.add(purchaseId);
      purchaseOrderIds.push(purchaseId);
    }
  }
  return purchaseOrderIds;
}

/** _compute_purchase_count: the number of distinct generated purchase orders. */
export function computePurchaseCount(sources: RepairPurchaseSources): number {
  return collectPurchaseOrderIds(sources).length;
}

/**
 * action_view_purchase_orders: one generated purchase order opens its form,
 * several open a list filtered on their ids. With no purchase order the base
 * form action is returned (Odoo sets type/res_model/views before branching on
 * count).
 */
export function buildPurchaseOrdersAction(input: {
  readonly purchaseIds: readonly bigint[];
}): ActionPlanRecord {
  const base = { resModel: 'purchase.order', type: 'ir.actions.act_window' } as const;
  if (input.purchaseIds.length === 1) {
    return { ...base, viewMode: 'form', resId: input.purchaseIds[0] };
  }
  if (input.purchaseIds.length > 1) {
    return {
      ...base,
      viewMode: 'list,form',
      name: 'Purchase Orders',
      domain: [['id', 'in', [...input.purchaseIds]]],
    };
  }
  return { ...base, viewMode: 'form' };
}
