// Pure parts of pos_stock's `stock.picking` and `stock.picking.type`
// extensions: picking and move values, the refund picking plan, owner
// assignment, confirmation-email filtering and the stock-report flag.

import { isZero } from './common';

export interface PickingVals {
  partner_id: number | false;
  user_id: false;
  picking_type_id: number;
  move_type: 'direct';
  location_id: number;
  location_dest_id: number;
  state: 'draft';
}

/** `_prepare_picking_vals` for a picking created from PoS order lines. */
export function preparePickingVals(input: {
  partnerId: number | null;
  pickingTypeId: number;
  locationId: number;
  locationDestId: number;
}): PickingVals {
  return {
    partner_id: input.partnerId ?? false,
    user_id: false,
    picking_type_id: input.pickingTypeId,
    move_type: 'direct',
    location_id: input.locationId,
    location_dest_id: input.locationDestId,
    state: 'draft',
  };
}

export interface StockableLine {
  id: number;
  productType: string;
  qtyToMove: number;
  qtyIsZero: boolean;
}

export interface StockableLineSplit {
  stockableIds: number[];
  positiveIds: number[];
  negativeIds: number[];
}

/**
 * `_create_picking_from_pos_order_lines`: stockable consumable lines split into
 * deliveries (positive) and returns (the rest).
 */
export function classifyStockableLines(lines: readonly StockableLine[]): StockableLineSplit {
  const stockable = lines.filter((line) => line.productType === 'consu' && !line.qtyIsZero);
  const positive = stockable.filter((line) => line.qtyToMove > 0);
  const positiveIds = new Set(positive.map((line) => line.id));
  const negative = stockable.filter((line) => !positiveIds.has(line.id));
  return {
    stockableIds: stockable.map((line) => line.id),
    positiveIds: positive.map((line) => line.id),
    negativeIds: negative.map((line) => line.id),
  };
}

export interface RefundableLine {
  qty: number;
  refundedQty: number;
  rounding: number;
}

/** A refund is full when every refundable line is fully refunded. */
export function isFullRefund(lines: readonly RefundableLine[]): boolean {
  return lines.every((line) => isZero(line.qty - line.refundedQty, line.rounding));
}

export type RefundPickingPlan = 'cancel' | 'reduce' | 'return';

/**
 * The refund branch of `_create_picking_from_pos_order_lines`: a full refund of
 * an undelivered order cancels its picking, a partial one reduces it, and
 * anything already delivered goes through a return picking.
 */
export function planRefundPicking(input: {
  isFullRefund: boolean;
  hasPickingsToCancel: boolean;
  hasDonePickings: boolean;
}): RefundPickingPlan {
  if (input.hasPickingsToCancel && !input.hasDonePickings) {
    return input.isFullRefund ? 'cancel' : 'reduce';
  }
  return 'return';
}

export interface ReducedMoveQty {
  newQty: number;
  action: 'cancel' | 'update';
}

/** The partial-refund move reduction: clamp at zero, cancel when it rounds to zero. */
export function computeReducedMoveQty(input: {
  moveQty: number;
  cancelQty: number;
  rounding: number;
}): ReducedMoveQty {
  const newQty = Math.max(0, input.moveQty - input.cancelQty);
  return { newQty, action: isZero(newQty, input.rounding) ? 'cancel' : 'update' };
}

export interface MoveGroupLine {
  id: number;
  productId: number;
  attributeValueIds: readonly number[];
}

export interface MoveGroup {
  productId: number;
  attributeValueIds: number[];
  lineIds: number[];
}

/**
 * `_create_move_from_pos_order_lines` grouping key:
 * `(product_id, tuple(sorted(attribute_value_ids)))`, in first-seen order.
 */
export function groupOrderLinesForMoves(lines: readonly MoveGroupLine[]): MoveGroup[] {
  const groups = new Map<string, MoveGroup>();
  for (const line of lines) {
    const attributeValueIds = [...line.attributeValueIds].sort((left, right) => left - right);
    const key = `${line.productId}:${attributeValueIds.join(',')}`;
    const group = groups.get(key);
    if (group) {
      group.lineIds.push(line.id);
    } else {
      groups.set(key, { productId: line.productId, attributeValueIds, lineIds: [line.id] });
    }
  }
  return [...groups.values()];
}

export interface ReturnPickingLocation {
  pickingTypeId: number;
  locationId: number;
}

/**
 * The refund branch of `_create_picking_from_pos_order_lines`: a dedicated
 * return operation type delivers to its destination, otherwise the outgoing
 * type is reused and the goods go back to its source.
 */
export function planReturnPickingLocation(input: {
  returnPickingType: { id: number; defaultLocationDestId: number } | null;
  pickingType: { id: number; defaultLocationSrcId: number };
}): ReturnPickingLocation {
  if (input.returnPickingType) {
    return {
      pickingTypeId: input.returnPickingType.id,
      locationId: input.returnPickingType.defaultLocationDestId,
    };
  }
  return {
    pickingTypeId: input.pickingType.id,
    locationId: input.pickingType.defaultLocationSrcId,
  };
}
