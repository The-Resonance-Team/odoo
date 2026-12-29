// Pure ports of the Odoo 20 pos_sale_stock extension of pos.order.
// Source: odoo-old/addons/pos_sale_stock/models/pos_order.py (pinned
// 67611077d3ee). The sync itself, its ORM writes and the picking actions stay
// in the caller; these functions decide quantities.

import { computeQuantity, floatCompare, floatIsZero, type UnitOfMeasure } from '@odoo/addon-uom';

// ---------------------------------------------------------------------------
// sync_from_ui (pos_order.py:9-59)
// ---------------------------------------------------------------------------

export interface ShipLaterPosLine {
  /** pos_line._get_qty_to_move(). */
  readonly qtyToMove: number;
  /** pos_line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** so_line.product_uom_id. */
  readonly saleLineUom: UnitOfMeasure;
}

export interface ExpectedQtyToShipLaterInput {
  /** The states of so_line.pos_order_line_ids.order_id.picking_ids. */
  readonly posPickingStates: readonly string[];
  /** so_line.product_id.type. */
  readonly productType: string;
  /** The PoS order lines of one sale order line. */
  readonly posLines: readonly ShipLaterPosLine[];
}

/**
 * sync_from_ui, get_expected_qty_to_ship_later (pos_order.py:30-35): only
 * when the PoS pickings all exist and are confirmed or assigned does the sale
 * line expect its PoS quantities to ship later, converted from the product UoM
 * to the sale line UoM without rounding (direction p2s). A service product
 * ships nothing.
 */
export function computeExpectedQtyToShipLater(input: ExpectedQtyToShipLaterInput): number {
  const pickingsReady =
    input.posPickingStates.length > 0 &&
    input.posPickingStates.every((state) => state === 'confirmed' || state === 'assigned');
  if (!pickingsReady || input.productType === 'service') return 0;
  let total = 0;
  for (const line of input.posLines) {
    total += computeQuantity(line.productUom, line.qtyToMove, line.saleLineUom, { round: false });
  }
  return total;
}

/**
 * sync_from_ui (pos_order.py:37): the delivered quantity used to reduce the
 * demand is at least the current delivered quantity.
 */
export function computeQtyDeliveredForDemand(
  qtyDelivered: number,
  expectedQtyToShipLater: number,
): number {
  return Math.max(qtyDelivered, expectedQtyToShipLater);
}

export interface NewDemandQtyInput {
  /** so_line.product_uom_qty. */
  readonly productUomQty: number;
  /** The delivered quantity after the max above. */
  readonly qtyDelivered: number;
  /** stock_move.uom_id.rounding, the UoM the comparison runs in. */
  readonly rounding: number;
}

/**
 * sync_from_ui (pos_order.py:38-41): the new demand is the ordered quantity
 * minus the delivered quantity, clamped to zero when the move UoM compares it
 * as zero or negative. The later conversion to the move UoM
 * (so_line.compute_uom_qty) is the caller's.
 */
export function computeNewDemandQty(input: NewDemandQtyInput): number {
  const newQty = input.productUomQty - input.qtyDelivered;
  if (floatCompare(newQty, 0, { precisionRounding: input.rounding }) <= 0) return 0;
  return newQty;
}

export interface WaitingPickingMove {
  /** move.product_uom_qty, in the move UoM. */
  readonly quantity: number;
  /** move.uom_id.rounding. */
  readonly rounding: number;
}

export interface WaitingPicking {
  readonly pickingId: bigint;
  readonly moves: readonly WaitingPickingMove[];
}

export interface WaitingPickingDecision {
  readonly pickingId: bigint;
  readonly action: 'cancel' | 'assign';
}

/**
 * sync_from_ui (pos_order.py:48-57): a waiting picking whose moves all have a
 * zero product_uom_qty is cancelled, otherwise it is assigned again to keep
 * its reservation right. An empty move list counts as all zero, like Python
 * all(). Each move is checked against its own UoM rounding.
 */
export function planWaitingPickingSync(
  pickings: readonly WaitingPicking[],
): WaitingPickingDecision[] {
  return pickings.map((picking) => ({
    pickingId: picking.pickingId,
    action: picking.moves.every((move) =>
      floatIsZero(move.quantity, { precisionRounding: move.rounding }),
    )
      ? 'cancel'
      : 'assign',
  }));
}

// ---------------------------------------------------------------------------
// _force_create_picking_real_time (pos_order.py:61-63)
// ---------------------------------------------------------------------------

/**
 * _force_create_picking_real_time (pos_order.py:61-63): create the picking in
 * real time when the base decision says so, or as soon as one PoS line comes
 * from a sale order.
 */
export function shouldForceCreatePickingRealTime(
  baseResult: boolean,
  hasSaleOrderOriginLine: boolean,
): boolean {
  return baseResult || hasSaleOrderOriginLine;
}
