// Pure ports of the Odoo 20 pos_sale_stock extensions of sale.order.line.
// Source: odoo-old/addons/pos_sale_stock/models/sale_order.py (pinned
// 67611077d3ee). Recordsets, the sudo, searches and the delivered-qty map
// stay in the caller; these functions decide the quantities.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

// ---------------------------------------------------------------------------
// _prepare_qty_delivered helpers (sale_order.py:21-50)
// ---------------------------------------------------------------------------

export interface PosDeliveredLine {
  /** line.qty, in the product UoM. */
  readonly qty: number;
  /** line.qty_delivered. */
  readonly qtyDelivered: number;
  /** line.order_id.state. */
  readonly orderState: string;
}

/**
 * _get_pos_line_qty (sale_order.py:24-26): a refund returns the goods through
 * incoming pickings, which qty_delivered ignores, so a non-positive PoS
 * quantity counts as itself.
 */
export function computePosLineQty(line: PosDeliveredLine): number {
  return line.qty > 0 ? line.qtyDelivered : line.qty;
}

/** line_filter (sale_order.py:38-39): cancelled and draft PoS orders are ignored. */
function isSettledOrderState(state: string): boolean {
  return state !== 'cancel' && state !== 'draft';
}

/**
 * _get_pos_delivered_qty (sale_order.py:28-36): only when the PoS lines have
 * pickings and all of them are done does the group deliver; the quantities are
 * converted from the product UoM to the sale line UoM without rounding
 * (direction p2s). Otherwise the group delivers nothing.
 */
function computePosDeliveredQty(
  lines: readonly PosDeliveredLine[],
  pickingStates: readonly string[],
  productUom: UnitOfMeasure,
  saleLineUom: UnitOfMeasure,
): number {
  if (pickingStates.length === 0 || !pickingStates.every((state) => state === 'done')) {
    return 0;
  }
  let total = 0;
  for (const line of lines) {
    total += computeQuantity(productUom, computePosLineQty(line), saleLineUom, { round: false });
  }
  return total;
}

export interface SaleLinePosDeliveredInput {
  /** sale_line.product_id.type. */
  readonly productType: string;
  /** sale_line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** sale_line.product_uom_id. */
  readonly saleLineUom: UnitOfMeasure;
  /** sale_line.pos_order_line_ids. */
  readonly posLines: readonly PosDeliveredLine[];
  /** sale_line.pos_order_line_ids.refund_orderline_ids. */
  readonly refundLines: readonly PosDeliveredLine[];
  /** order.picking_ids states of the settled pos lines' orders. */
  readonly posPickingStates: readonly string[];
  /** order.picking_ids states of the settled refund lines' orders. */
  readonly refundPickingStates: readonly string[];
}

/**
 * _prepare_qty_delivered (sale_order.py:21-50): what the addon adds to the
 * super delivered quantity of one sale line. Service products are skipped;
 * otherwise the settled PoS lines and their refunds are each converted and
 * summed when their pickings are all done. Odoo adds each non-zero group to
 * its delivered-qty map; the map itself is the caller's.
 */
export function computeSaleLinePosDeliveredQty(input: SaleLinePosDeliveredInput): number {
  if (input.productType === 'service') return 0;
  const posLines = input.posLines.filter((line) => isSettledOrderState(line.orderState));
  const refundLines = input.refundLines.filter((line) => isSettledOrderState(line.orderState));
  const posQty = computePosDeliveredQty(
    posLines,
    input.posPickingStates,
    input.productUom,
    input.saleLineUom,
  );
  const refundQty = computePosDeliveredQty(
    refundLines,
    input.refundPickingStates,
    input.productUom,
    input.saleLineUom,
  );
  return posQty + refundQty;
}

// ---------------------------------------------------------------------------
// _get_qty_procurement (sale_order.py:52-59)
// ---------------------------------------------------------------------------

export interface ProcurementPosLine {
  /** line.qty, in the product UoM. */
  readonly qty: number;
  /** line.order_id.state. */
  readonly orderState: string;
}

export interface QtyProcurementExtensionInput {
  /** sale_line.is_downpayment. */
  readonly isDownpayment: boolean;
  readonly productUom: UnitOfMeasure;
  readonly saleLineUom: UnitOfMeasure;
  /** sale_line.pos_order_line_ids. */
  readonly posLines: readonly ProcurementPosLine[];
  /** sale_line.pos_order_line_ids.refund_orderline_ids. */
  readonly refundLines: readonly ProcurementPosLine[];
}

/**
 * _get_qty_procurement (sale_order.py:52-59): the quantity settled in the PoS
 * is delivered by the PoS pickings and must not be procured again by the sale
 * order. A downpayment line adds nothing. The settled PoS and refund lines are
 * converted from the product UoM to the sale line UoM without rounding
 * (direction p2s) and summed; the super quantity is the caller's.
 */
export function computeQtyProcurementExtension(input: QtyProcurementExtensionInput): number {
  if (input.isDownpayment) return 0;
  let total = 0;
  for (const line of [...input.posLines, ...input.refundLines]) {
    if (!isSettledOrderState(line.orderState)) continue;
    total += computeQuantity(input.productUom, line.qty, input.saleLineUom, { round: false });
  }
  return total;
}

// ---------------------------------------------------------------------------
// _get_read_converted_extra_items (sale_order.py:61-81)
// ---------------------------------------------------------------------------

export interface ConvertedMoveLine {
  readonly pickingId: bigint;
  /** stock.move.line.id, the secondary sort key. */
  readonly id: bigint;
  /** line.lot_id.name, null when no lot is set. */
  readonly lotName: string | null;
  readonly quantity: number;
}

export interface ConvertedLotItems {
  /** lot_names, only the move lines that carry a lot. */
  readonly lot_names?: readonly string[];
  /** lot_qty_by_name, summed per lot name. */
  readonly lot_qty_by_name?: Readonly<Record<string, number>>;
}

/**
 * _get_read_converted_extra_items (sale_order.py:61-81): for a lot or serial
 * tracked sale line, the lots of the first picking (ordered by picking id then
 * move line id) and their summed quantities are added to the converted line
 * data. The search, its domain and the product moves stay in the caller;
 * candidates must already be the matching non-inventory move lines.
 */
export function computeReadConvertedLotItems(input: {
  /** sale_line.product_id.tracking. */
  readonly tracking: string;
  readonly moveLines: readonly ConvertedMoveLine[];
}): ConvertedLotItems {
  if (input.tracking !== 'lot' && input.tracking !== 'serial') return {};
  const sorted = [...input.moveLines].sort((left, right) => {
    if (left.pickingId !== right.pickingId) return left.pickingId < right.pickingId ? -1 : 1;
    if (left.id === right.id) return 0;
    return left.id < right.id ? -1 : 1;
  });
  const firstPickingId = sorted[0]?.pickingId;
  const moveLines = sorted.filter((line) => line.pickingId === firstPickingId);
  const lotNames: string[] = [];
  const lotQtyByName: Record<string, number> = {};
  for (const line of moveLines) {
    if (line.lotName === null) continue;
    lotNames.push(line.lotName);
    lotQtyByName[line.lotName] = (lotQtyByName[line.lotName] ?? 0) + line.quantity;
  }
  return { lot_names: lotNames, lot_qty_by_name: lotQtyByName };
}
