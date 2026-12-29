// Pure ports of Odoo 20 stock.picking subcontracting bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/stock_picking.py
//   _compute_subcontracting_source_purchase_count :14-19
//   action_view_subcontracting_source_purchase    :21-38
//   _get_subcontracting_source_purchase           :40-45
//   _get_subcontract_mo_confirmation_ctx          :47-50
// The translated action title and the window action opening stay with the
// caller.

import type { DomainLeaf } from './product';

export interface SubcontractingSourceResupplyMove {
  /** location_dest_id.is_subcontract(). */
  readonly locationDestIsSubcontract: boolean;
  /** location_dest_id ... reference_ids.move_ids. */
  readonly referenceMoves: readonly {
    readonly isSubcontract: boolean;
    /** purchase_line_id.order_id. */
    readonly purchaseOrderId: bigint | null;
  }[];
}

/**
 * _get_subcontracting_source_purchase (stock_picking.py:40-45): no source POs
 * when subcontracting details are already visible; otherwise the distinct POs
 * of subcontracted moves behind resupply moves.
 */
export function selectSubcontractingSourcePurchaseIds(input: {
  readonly showSubcontractingDetailsVisible: boolean;
  readonly moves: readonly SubcontractingSourceResupplyMove[];
}): bigint[] {
  if (input.showSubcontractingDetailsVisible) return [];
  const orderIds = new Set<bigint>();
  for (const move of input.moves) {
    if (!move.locationDestIsSubcontract) continue;
    for (const refMove of move.referenceMoves) {
      if (refMove.isSubcontract && refMove.purchaseOrderId !== null) {
        orderIds.add(refMove.purchaseOrderId);
      }
    }
  }
  return [...orderIds];
}

/** _compute_subcontracting_source_purchase_count (stock_picking.py:14-19). */
export function computeSubcontractingSourcePurchaseCount(input: {
  readonly showSubcontractingDetailsVisible: boolean;
  readonly moves: readonly SubcontractingSourceResupplyMove[];
}): number {
  return selectSubcontractingSourcePurchaseIds(input).length;
}

export interface SourcePurchaseAction {
  readonly res_model: 'purchase.order';
  readonly type: 'ir.actions.act_window';
  readonly view_mode: 'form' | 'list,form';
  readonly res_id?: bigint;
  readonly name?: string;
  readonly domain?: readonly DomainLeaf[];
}

/**
 * action_view_subcontracting_source_purchase (stock_picking.py:21-38): one
 * source PO opens the form view, several open the filtered list. listTitle is
 * the caller's translation of "Source PO of %s".
 */
export function buildSourcePurchaseAction(input: {
  readonly orderIds: readonly bigint[];
  readonly listTitle: string;
}): SourcePurchaseAction {
  if (input.orderIds.length === 1) {
    return {
      res_model: 'purchase.order',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_id: input.orderIds[0],
    };
  }
  return {
    res_model: 'purchase.order',
    type: 'ir.actions.act_window',
    name: input.listTitle,
    domain: [{ field: 'id', operator: 'in', value: [...input.orderIds] }],
    view_mode: 'list,form',
  };
}

/** _get_subcontract_mo_confirmation_ctx (stock_picking.py:47-50). */
export function withPurchaseOrderToNotify(input: {
  readonly baseContext: Readonly<Record<string, unknown>>;
  /** move_ids.purchase_line_id.order_id ids, caller-resolved. */
  readonly purchaseOrderIds: readonly bigint[];
}): Record<string, unknown> {
  return { ...input.baseContext, po_to_notify: [...input.purchaseOrderIds] };
}
