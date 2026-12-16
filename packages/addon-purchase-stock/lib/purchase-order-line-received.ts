// Pure ports of Odoo 20 purchase_stock purchase.order.line received-quantity
// computes and checks.
// Source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
//   _compute_qty_received_method :39-43
//   _get_po_line_moves          :45-51
//   _prepare_qty_received       :61-87
//   _compute_forecasted_issue   :89-99
//   _update_date_planned        :466-472
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. UoM conversions come from @odoo/addon-uom.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface QtyReceivedMethodLine {
  readonly displayType?: string | null;
  /** product_id.type: 'consu', 'product' (storable) or 'service'. */
  readonly productType: string;
  readonly qtyReceivedMethod?: string | null;
}

/**
 * _compute_qty_received_method (purchase_order_line.py:39-43): a consumable
 * product line receives through its stock moves; display lines are untouched.
 */
export function computeQtyReceivedMethod<T extends QtyReceivedMethodLine>(
  lines: readonly T[],
): T[] {
  return lines.map((line) =>
    !line.displayType && line.productType === 'consu'
      ? { ...line, qtyReceivedMethod: 'stock_moves' }
      : line,
  );
}

export interface PoLineMove {
  readonly id: bigint;
  readonly productId: bigint;
  readonly date: Date;
}

/**
 * _get_po_line_moves (purchase_order_line.py:45-51): the moves of the line's
 * product, restricted to the accrual entry date when one is given. Odoo
 * compares the move date's user-local day; contextToday resolves that
 * conversion and defaults to the date as stored.
 */
export function selectPoLineMoves(
  moves: readonly PoLineMove[],
  productId: bigint,
  accrualDate: Date | null = null,
  contextToday: (date: Date) => Date = (date) => date,
): PoLineMove[] {
  const productMoves = moves.filter((move) => move.productId === productId);
  if (!accrualDate) return productMoves;
  const limit = accrualDate.toISOString().slice(0, 10);
  return productMoves.filter((move) => contextToday(move.date).toISOString().slice(0, 10) <= limit);
}

export interface ReceivedMove {
  readonly state: string;
  /** move.quantity, in move.uom_id. */
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
  /** _is_purchase_return(). */
  readonly isPurchaseReturn: boolean;
  /** origin_returned_move_id; null when the move is no return. */
  readonly originReturnedMoveId: bigint | null;
  readonly toRefund: boolean;
  /** origin_returned_move_id._is_dropshipped(). */
  readonly originReturnedIsDropshipped?: boolean;
  /** origin_returned_move_id._is_dropshipped_returned(). */
  readonly originReturnedIsDropshippedReturned?: boolean;
  /** origin_returned_move_id._is_purchase_return(). */
  readonly originReturnedIsPurchaseReturn?: boolean;
  /** _should_count_for_quantity_received(). */
  readonly shouldCountForQuantityReceived?: boolean;
}

export interface ReceivedQuantityInput {
  readonly moves: readonly ReceivedMove[];
  /** line.uom_id. */
  readonly lineUom: UnitOfMeasure;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
}

/**
 * _prepare_qty_received (purchase_order_line.py:61-87): the received quantity
 * summed over the line's done moves, in the line UoM. A purchase return is
 * deducted when it refunds or has no origin; a dropship returned to stock is
 * ignored; a returned move of a purchase return that is not a refund, and any
 * move that should not count, are ignored; anything else is added.
 */
export function computeQtyReceived(input: ReceivedQuantityInput): number {
  const convert = (move: ReceivedMove): number =>
    computeQuantity(move.uom, move.quantity, input.lineUom, {
      digits: input.digits,
      roundingMethod: 'HALF-UP',
    });
  let total = 0;
  for (const move of input.moves) {
    if (move.state !== 'done') continue;
    if (move.isPurchaseReturn) {
      if (!move.originReturnedMoveId || move.toRefund) total -= convert(move);
    } else if (
      move.originReturnedMoveId &&
      move.originReturnedIsDropshipped &&
      !move.originReturnedIsDropshippedReturned
    ) {
      // The dropship was returned to stock, not to the supplier: no receipt.
    } else if (
      (move.originReturnedMoveId && move.originReturnedIsPurchaseReturn && !move.toRefund) ||
      !move.shouldCountForQuantityReceived
    ) {
      // Not counted.
    } else {
      total += convert(move);
    }
  }
  return total;
}

export interface ForecastedIssueLine {
  /** Whether product_id is set. */
  readonly hasProduct: boolean;
  readonly state: string;
  /** product_uom_qty. */
  readonly productUomQty: number;
  /** product.virtual_available with the order's warehouse and date_planned. */
  readonly virtualAvailable: number;
}

/**
 * _compute_forecasted_issue (purchase_order_line.py:89-99): a line with a
 * product forecasts an issue when the virtual availability projected to its
 * planned date is negative; a draft line adds its own ordered quantity, since
 * it is not reserved yet.
 */
export function computeForecastedIssue(line: ForecastedIssueLine): boolean {
  if (!line.hasProduct) return false;
  let virtualAvailable = line.virtualAvailable;
  if (line.state === 'draft') virtualAvailable += line.productUomQty;
  return virtualAvailable < 0;
}

export interface MoveDateUpdate {
  readonly state: string;
  readonly pickingTypeCode: string;
  readonly date: Date | null;
  readonly dateDeadline: Date | null;
}

export interface MoveDateUpdateResult<T extends MoveDateUpdate> {
  readonly move: T;
  readonly changed: boolean;
}

/**
 * _update_move_dates (purchase_order_line.py:171-185): open moves of the line
 * (or, without open moves, of its destinations) get the planned date on
 * incoming receipts as their scheduled date and elsewhere as their deadline;
 * the promised date only updates the deadline of incoming receipts.
 */
export function updateMoveDates<T extends MoveDateUpdate>(
  moves: readonly T[],
  datePlanned: Date | null,
  datePromised: Date | null,
): MoveDateUpdateResult<T>[] {
  if (!datePlanned && !datePromised) return moves.map((move) => ({ move, changed: false }));
  const open = moves.filter((move) => move.state !== 'done' && move.state !== 'cancel');
  return moves.map((move) => {
    if (!open.includes(move)) return { move, changed: false };
    let updated = move;
    let changed = false;
    if (datePlanned) {
      updated =
        move.pickingTypeCode === 'incoming'
          ? { ...updated, date: datePlanned }
          : { ...updated, dateDeadline: datePlanned };
      changed = true;
    }
    if (datePromised && move.pickingTypeCode === 'incoming') {
      updated = { ...updated, dateDeadline: datePromised };
      changed = true;
    }
    return { move: updated, changed };
  });
}

export interface DatePlannedUpdateInput {
  /** move_ids state values. */
  readonly moveStates: readonly string[];
}

/**
 * _update_date_planned (purchase_order_line.py:466-472): the line date is
 * updated when it has no move or an open move; the moves are updated only when
 * an open move exists.
 */
export function decideDatePlannedUpdate(input: DatePlannedUpdateInput): {
  readonly updateLine: boolean;
  readonly updateMoves: boolean;
} {
  const hasOpenMove = input.moveStates.some((state) => state !== 'done' && state !== 'cancel');
  return {
    updateLine: input.moveStates.length === 0 || hasOpenMove,
    updateMoves: hasOpenMove,
  };
}
