// Pure ports of the Odoo 20 pos_sale_stock extension of pos.order.line.
// Source: odoo-old/addons/pos_sale_stock/models/pos_order_line.py (pinned
// 67611077d3ee). Recordsets, ORM computes and stock rule launches stay in the
// caller; these functions decide quantities and selections.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

// ---------------------------------------------------------------------------
// _get_qty_to_move (pos_order_line.py:9-15)
// ---------------------------------------------------------------------------

export interface QtyToMoveInput {
  /** line.qty. */
  readonly qty: number;
  /** Whether line.sale_order_line_id is set. */
  readonly hasSaleLine: boolean;
  /** sale_line.product_uom_qty - sale_line.qty_delivered, in the sale line UoM. */
  readonly saleLineQtyLeft: number;
  /** sale_line.product_uom_id. */
  readonly saleLineUom: UnitOfMeasure;
  /** sale_line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** super()._get_qty_to_move(), the quantity without a sale order link. */
  readonly fallbackQty: number;
}

/**
 * _get_qty_to_move (pos_order_line.py:9-15): only ship what the linked sale
 * order still owes. A negative PoS quantity or no sale line keeps the super
 * quantity. The remaining sale quantity is converted from the sale line UoM to
 * the product UoM without rounding (pos_sale _convert_qty, direction s2p),
 * clamped at zero, then capped by the PoS quantity.
 */
export function computeQtyToMove(input: QtyToMoveInput): number {
  if (!input.hasSaleLine || input.qty < 0) return input.fallbackQty;
  const converted = computeQuantity(input.saleLineUom, input.saleLineQtyLeft, input.productUom, {
    round: false,
  });
  return Math.min(input.qty, Math.max(converted, 0));
}

// ---------------------------------------------------------------------------
// _compute_qty_delivered (pos_order_line.py:17-49)
// ---------------------------------------------------------------------------

export interface PosLineDelivery {
  readonly lineId: bigint;
  readonly productId: bigint | null;
  /** line.product_id.type. */
  readonly productType: string;
  /** line.qty, in the product UoM. */
  readonly qty: number;
  /** line._get_qty_to_move(), in the product UoM. */
  readonly qtyToMove: number;
  /** super()._compute_qty_delivered() for this line. */
  readonly baseQtyDelivered: number;
}

export interface PosDeliveryMove {
  readonly productId: bigint | null;
  readonly state: string;
  readonly quantity: number;
}

export interface PosDeliveryOrder {
  /** order.state. */
  readonly orderState: string;
  /** order.shipping_date. */
  readonly shippingDate: Date | null;
  /** Whether order.picking_ids has at least one done outgoing picking. */
  readonly hasDoneOutgoingPicking: boolean;
  /** The moves of those done outgoing pickings. */
  readonly moves: readonly PosDeliveryMove[];
  readonly lines: readonly PosLineDelivery[];
}

export interface PosLineDeliveredQty {
  readonly lineId: bigint;
  readonly qtyDelivered: number;
}

/**
 * _compute_qty_delivered (pos_order_line.py:17-49): only paid or done orders
 * are recomputed. Without a done outgoing picking every line is zero.
 * Otherwise a line without shipping date counts its _get_qty_to_move, a
 * non-consu line counts zero, and a consu line takes at most its quantity from
 * the done moves of its product, sharing a per-product remainder. The
 * remainder map is shared across orders, as in Odoo, where it is allocated
 * once before the order loop; a remainder of exactly zero is falsy and falls
 * back to the move total, exactly like the Python dict.get(..., False) check.
 */
export function computePosLinesQtyDelivered(
  orders: readonly PosDeliveryOrder[],
): PosLineDeliveredQty[] {
  const qtyLeftToAssign = new Map<bigint | null, number>();
  const results: PosLineDeliveredQty[] = [];
  for (const order of orders) {
    for (const line of order.lines) {
      if (order.orderState !== 'paid' && order.orderState !== 'done') {
        results.push({ lineId: line.lineId, qtyDelivered: line.baseQtyDelivered });
        continue;
      }
      if (!order.hasDoneOutgoingPicking) {
        results.push({ lineId: line.lineId, qtyDelivered: 0 });
        continue;
      }
      if (!order.shippingDate) {
        results.push({ lineId: line.lineId, qtyDelivered: line.qtyToMove });
        continue;
      }
      if (line.productType !== 'consu') {
        results.push({ lineId: line.lineId, qtyDelivered: 0 });
        continue;
      }
      const moveQty = order.moves
        .filter((move) => move.state === 'done' && move.productId === line.productId)
        .reduce((sum, move) => sum + move.quantity, 0);
      const qtyLeft = qtyLeftToAssign.get(line.productId);
      if (qtyLeft) {
        const qtyDelivered = Math.min(line.qty, qtyLeft);
        qtyLeftToAssign.set(line.productId, qtyLeft - qtyDelivered);
        results.push({ lineId: line.lineId, qtyDelivered });
        continue;
      }
      const qtyDelivered = Math.min(line.qty, moveQty);
      qtyLeftToAssign.set(line.productId, moveQty - qtyDelivered);
      results.push({ lineId: line.lineId, qtyDelivered });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// _launch_stock_rule_from_pos_order_lines (pos_order_line.py:51-55)
// ---------------------------------------------------------------------------

export interface StockMoveRef {
  readonly id: bigint;
  readonly state: string;
}

/**
 * _launch_stock_rule_from_pos_order_lines (pos_order_line.py:51-55): the
 * moves rolled up from the sale order lines are cancelled unless they are
 * already cancelled or done. Launching the stock rule and the cancel write
 * stay in the caller.
 */
export function selectCancellableMoveIds(moves: readonly StockMoveRef[]): bigint[] {
  return moves
    .filter((move) => move.state !== 'cancel' && move.state !== 'done')
    .map((move) => move.id);
}
