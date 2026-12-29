// purchase.order extensions (odoo-old/addons/purchase_repair/models/purchase_order.py):
//   _compute_repair_count      :13-16
//   _get_repair_orders         :18-20
//   action_view_repair_orders  :22-36
//
// ORM recordset traversal and actions stay in the caller; these functions
// decide the repair-order ids and the action shape.

import type { ActionPlanRecord } from './action';

export interface PurchaseRepairSources {
  /** repair_id of each move reached through order_line.move_dest_ids. */
  readonly orderLineDestMoveRepairIds: readonly (bigint | null)[];
  /** repair_id of each move reached through reference_ids.move_ids. */
  readonly referenceMoveRepairIds: readonly (bigint | null)[];
}

/**
 * _get_repair_orders: the unique repair orders behind a purchase order,
 * unioning order-line destination moves and reference moves (a recordset
 * union, so order is preserved and duplicates are removed).
 */
export function collectRepairOrderIds(sources: PurchaseRepairSources): bigint[] {
  const repairOrderIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const repairId of [
    ...sources.orderLineDestMoveRepairIds,
    ...sources.referenceMoveRepairIds,
  ]) {
    if (repairId !== null && !seen.has(repairId)) {
      seen.add(repairId);
      repairOrderIds.push(repairId);
    }
  }
  return repairOrderIds;
}

/** _compute_repair_count: the number of distinct source repair orders. */
export function computeRepairCount(sources: PurchaseRepairSources): number {
  return collectRepairOrderIds(sources).length;
}

/**
 * action_view_repair_orders: one source repair opens its form, several open
 * a list filtered on their ids. With no source repair the base form action
 * is returned (Odoo sets type/res_model/views before branching on count).
 */
export function buildRepairOrdersAction(input: {
  readonly repairIds: readonly bigint[];
  readonly purchaseName: string;
}): ActionPlanRecord {
  const base = { resModel: 'repair.order', type: 'ir.actions.act_window' } as const;
  if (input.repairIds.length === 1) {
    return { ...base, viewMode: 'form', resId: input.repairIds[0] };
  }
  if (input.repairIds.length > 1) {
    return {
      ...base,
      viewMode: 'list,form',
      name: `Repair Source of ${input.purchaseName}`,
      domain: [['id', 'in', [...input.repairIds]]],
    };
  }
  return { ...base, viewMode: 'form' };
}
