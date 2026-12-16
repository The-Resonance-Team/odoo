// Pure port of Odoo 20 purchase_stock purchase.order.line picking choice.
// Source: odoo-old/addons/purchase_stock/models/purchase_order_line.py:187-225
// (_create_or_update_picking).
//
// The function takes plain values: no recordset, ORM cache, database or
// translation.

import type { PickingState } from '@odoo/addon-stock';

export interface LinePicking {
  readonly pickingId: bigint;
  readonly state: PickingState;
  readonly locationDestUsage: string;
}

export interface PickingSelectionInput {
  readonly productQty: number;
  readonly qtyReceived: number;
  /** context previous_product_qty[line.id], 0 when absent. */
  readonly previousQty: number;
  readonly linePickings: readonly LinePicking[];
  readonly orderPickings: readonly LinePicking[];
}

export interface PickingSelection {
  /** The receipt to put the move on; null creates a move without picking. */
  readonly pickingId: bigint | null;
  readonly diffQty: number;
  /** True when no move should be created at all. */
  readonly skip: boolean;
}

function usable(picking: LinePicking): boolean {
  return (
    picking.state !== 'done' &&
    picking.state !== 'cancel' &&
    (picking.locationDestUsage === 'internal' ||
      picking.locationDestUsage === 'transit' ||
      picking.locationDestUsage === 'customer')
  );
}

/**
 * _create_or_update_picking (purchase_order_line.py:187-225), picking choice:
 * prefer the line's own receipt, then the order's, then for a negative
 * quantity difference the last outgoing one. A line whose quantity exceeds
 * what was received and is positive but has no picking creates no move.
 */
export function selectPickingForLine(input: PickingSelectionInput): PickingSelection {
  const diffQty = input.productQty - input.previousQty;
  let pickingId: bigint | null =
    input.linePickings.filter(usable).map((picking) => picking.pickingId)[0] ?? null;
  if (pickingId === null) {
    pickingId = input.orderPickings.filter(usable).map((picking) => picking.pickingId)[0] ?? null;
  }
  if (pickingId === null && diffQty < 0) {
    const outPickings = input.linePickings.filter(
      (picking) =>
        picking.state !== 'done' &&
        picking.state !== 'cancel' &&
        picking.locationDestUsage === 'supplier',
    );
    pickingId = outPickings.length > 0 ? outPickings[outPickings.length - 1].pickingId : null;
  }
  const skip =
    pickingId === null && !(input.productQty > input.qtyReceived) && input.productQty > 0;
  return { pickingId, diffQty, skip };
}
