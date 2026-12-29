// Pure parts of pos_stock's `pos.order` and `pos.order.line` extensions:
// picking counts, the picking decision tree, costing decisions, procurement
// dates and pack-lot command normalization.

export interface PickingCounts {
  pickingCount: number;
  failedPickings: boolean;
}

/** `_compute_picking_count` over picking states (done is the only success). */
export function computePickingCounts(pickingStates: readonly string[]): PickingCounts {
  return {
    pickingCount: pickingStates.length,
    failedPickings: pickingStates.some((state) => state !== 'done'),
  };
}

/** `_should_create_picking_real_time`. */
export function shouldCreatePickingRealTime(
  updateStockAtClosing: boolean,
  forceCreate: boolean,
): boolean {
  return !updateStockAtClosing || forceCreate;
}

/** `_force_create_picking_real_time`. */
export function forceCreatePickingRealTime(input: {
  angloSaxonAccounting: boolean;
  toInvoice: boolean;
  refundedShippingDate: string | null;
}): boolean {
  return (input.angloSaxonAccounting && input.toInvoice) || Boolean(input.refundedShippingDate);
}

export type OrderPickingPlan =
  | 'none'
  | 'pickings-from-lines'
  | 'launch-stock-rule'
  | 'pickings-real-time';

/**
 * `pos.order._create_order_picking`: an existing picking wins; a shipping date
 * either builds pickings from the lines (refund of a shipped order) or
 * launches the stock rule; otherwise real-time stock creates the pickings.
 */
export function planOrderPicking(input: {
  hasPicking: boolean;
  shippingDate: boolean;
  isRefund: boolean;
  hasRefundedOrder: boolean;
  shouldCreatePickingRealTime: boolean;
}): OrderPickingPlan {
  if (input.hasPicking) {
    return 'none';
  }
  if (input.shippingDate) {
    return input.isRefund && input.hasRefundedOrder ? 'pickings-from-lines' : 'launch-stock-rule';
  }
  return input.shouldCreatePickingRealTime ? 'pickings-real-time' : 'none';
}

/** `_prepare_missing_invoice_moves`: create a late picking when none existed. */
export function shouldCreateMissingInvoicePicking(input: {
  isPickingCreated: boolean;
  shouldCreatePickingRealTime: boolean;
  sessionState: string;
}): boolean {
  return (
    !input.isPickingCreated && input.shouldCreatePickingRealTime && input.sessionState !== 'closed'
  );
}

/**
 * `_get_pos_anglo_saxon_price_unit`: the valued move price when there are
 * moves, else the standard price for standard/AVCO and the FIFO value per unit
 * for FIFO.
 */
export function computePosAngloSaxonPriceUnit(input: {
  hasMoves: boolean;
  movePriceUnit: number;
  costMethod: string;
  standardPrice: number;
  fifoValue: number;
  quantity: number;
}): number {
  if (input.hasMoves) {
    return input.movePriceUnit;
  }
  if (input.costMethod === 'standard' || input.costMethod === 'average') {
    return input.standardPrice;
  }
  return input.quantity ? input.fifoValue / input.quantity : 0;
}

/** `_is_product_storable_fifo_avco`. */
export function isProductStorableFifoAvco(input: {
  isStorable: boolean;
  costMethod: string;
}): boolean {
  return input.isStorable && (input.costMethod === 'fifo' || input.costMethod === 'average');
}

export interface CostLine {
  isStorable: boolean;
  costMethod: string;
}

/**
 * `_get_total_cost_in_real_time_lines`: with real-time pickings every line is
 * kept; otherwise storable FIFO/AVCO lines are left to the closing compute.
 */
export function selectLinesForRealTimeCost<T extends CostLine>(
  lines: readonly T[],
  createPickingRealTime: boolean,
): T[] {
  if (createPickingRealTime) {
    return [...lines];
  }
  return lines.filter(
    (line) =>
      !isProductStorableFifoAvco({ isStorable: line.isStorable, costMethod: line.costMethod }),
  );
}

/** `_compute_total_cost_at_session_closing`: only storable FIFO/AVCO lines. */
export function selectLinesForClosingCost<T extends CostLine>(lines: readonly T[]): T[] {
  return lines.filter((line) =>
    isProductStorableFifoAvco({ isStorable: line.isStorable, costMethod: line.costMethod }),
  );
}

export interface ShippingDateUpdatePlan {
  orderShippingDate: string;
  pickingIds: number[];
}

/**
 * `process_saved_payments`: a saved shipping date is written on the order and
 * reschedules its pickings that are neither done nor cancelled.
 */
export function planShippingDateUpdate(input: {
  shippingDate: string | null;
  pickings: readonly { id: number; state: string }[];
}): ShippingDateUpdatePlan | null {
  if (!input.shippingDate) {
    return null;
  }
  return {
    orderShippingDate: input.shippingDate,
    pickingIds: input.pickings
      .filter((picking) => picking.state !== 'done' && picking.state !== 'cancel')
      .map((picking) => picking.id),
  };
}
