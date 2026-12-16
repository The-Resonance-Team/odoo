// Pure ports of the Odoo 20 sale_stock extensions of sale.order.line.
// Source: odoo-old/addons/sale_stock/models/sale_order_line.py (pinned
// 67611077d3ee). Recordsets, reads, writes and procurement launches stay in
// the caller; these functions decide values.

import { computeQuantityProductUom } from '@odoo/addon-stock';
import { isZeroProductUnit } from '@odoo/addon-uom';

import type { SaleInvoiceStatus } from '@odoo/addon-sale';

/** A resolved uom.uom: identity, factor and optional relative factor. */
export interface UomRef {
  readonly id: bigint;
  readonly factor: number;
  readonly relativeFactor?: number;
}

// ---------------------------------------------------------------------------
// _compute_warehouse_id (:27-47)
// ---------------------------------------------------------------------------

export interface StockRuleRef {
  /** stock.rule.route_id.sequence, the first search order key. */
  readonly routeSequence: number;
  readonly sequence: number;
  /** stock.rule.location_src_id.warehouse_id. */
  readonly locationSrcWarehouseId: bigint | null;
}

export interface LineWarehouseInput {
  /** line.order_id.warehouse_id. */
  readonly orderWarehouseId: bigint | null;
  readonly routeIds: readonly bigint[];
  /** The rules matching the order's customer destination and non-push action. */
  readonly rules: readonly StockRuleRef[];
}

/**
 * _compute_warehouse_id (sale_order_line.py:27-47): the order warehouse is
 * the default. With routes, the first rule in route/sequence order wins, but
 * rules pulling from the order warehouse (or from no warehouse) are preferred
 * over rules from another warehouse, and the line takes that rule's source
 * warehouse. Odoo's search and sort are the caller's.
 */
export function computeLineWarehouseId(input: LineWarehouseInput): bigint | null {
  if (input.routeIds.length === 0) return input.orderWarehouseId;
  const ordered = input.rules
    .map((rule, index) => ({ rule, index }))
    .sort(
      (left, right) =>
        left.rule.routeSequence - right.rule.routeSequence ||
        left.rule.sequence - right.rule.sequence ||
        left.index - right.index,
    )
    .map(({ rule }) => rule);
  const preferred = ordered
    .map((rule, index) => ({ rule, index }))
    .sort(
      (left, right) =>
        warehouseKey(left.rule, input.orderWarehouseId) -
          warehouseKey(right.rule, input.orderWarehouseId) || left.index - right.index,
    );
  if (preferred.length === 0) return input.orderWarehouseId;
  return preferred[0].rule.locationSrcWarehouseId;
}

function warehouseKey(rule: StockRuleRef, orderWarehouseId: bigint | null): number {
  return rule.locationSrcWarehouseId === null || rule.locationSrcWarehouseId === orderWarehouseId
    ? 0
    : 1;
}

// ---------------------------------------------------------------------------
// _compute_qty_to_deliver (:49-59)
// ---------------------------------------------------------------------------

export interface QtyToDeliverInput {
  readonly state: string;
  /** line.is_storable. */
  readonly isStorable: boolean;
  /** Whether line.product_uom_id is set. */
  readonly hasProductUom: boolean;
  readonly productUomQty: number;
  readonly qtyDelivered: number;
  /** The states of line.move_ids. */
  readonly moveStates: readonly string[];
}

export interface QtyToDeliverResult {
  readonly qtyToDeliver: number;
  readonly displayQtyWidget: boolean;
}

/**
 * _compute_qty_to_deliver (sale_order_line.py:49-59): the widget shows for a
 * draft/sent/sale storable line with a UoM and a positive remaining quantity,
 * except on a confirmed line whose moves are all done or cancelled.
 */
export function computeQtyToDeliver(input: QtyToDeliverInput): QtyToDeliverResult {
  const qtyToDeliver = input.productUomQty - input.qtyDelivered;
  let displayQtyWidget = false;
  if (
    (input.state === 'draft' || input.state === 'sent' || input.state === 'sale') &&
    input.isStorable &&
    input.hasProductUom &&
    qtyToDeliver > 0
  ) {
    const allMovesSettled = input.moveStates.every(
      (state) => state === 'done' || state === 'cancel',
    );
    displayQtyWidget = !(input.state === 'sale' && allMovesSettled);
  }
  return { qtyToDeliver, displayQtyWidget };
}

// ---------------------------------------------------------------------------
// _compute_is_mto (:152-176)
// ---------------------------------------------------------------------------

export interface IsMtoInput {
  readonly displayQtyWidget: boolean;
  readonly lineRouteIds: readonly bigint[];
  readonly productRouteIds: readonly bigint[];
  /** product.category.total_route_ids. */
  readonly categoryTotalRouteIds: readonly bigint[];
  /** warehouse.mto_pull_id.route_id, null when no MTO route exists. */
  readonly mtoRouteId: bigint | null;
}

/**
 * _compute_is_mto (sale_order_line.py:152-176): without the quantity widget
 * the line is not MTO. The line's own routes win, otherwise the product and
 * category routes; the line is MTO when they contain the warehouse's MTO
 * route. Finding the global MTO route is the caller's.
 */
export function computeIsMto(input: IsMtoInput): boolean {
  if (!input.displayQtyWidget) return false;
  const productRoutes =
    input.lineRouteIds.length > 0
      ? input.lineRouteIds
      : [...input.productRouteIds, ...input.categoryTotalRouteIds];
  return input.mtoRouteId !== null && productRoutes.includes(input.mtoRouteId);
}

// ---------------------------------------------------------------------------
// _get_consu_qty_delivered_method (:178-179)
// ---------------------------------------------------------------------------

/** _get_consu_qty_delivered_method: consumable products are delivered by stock moves. */
export const CONSU_QTY_DELIVERED_METHOD = 'stock_move';

// ---------------------------------------------------------------------------
// _prepare_qty_delivered (:185-210)
// ---------------------------------------------------------------------------

export interface DeliveredMove {
  readonly state: string;
  readonly quantity: number;
  readonly uom: UomRef;
  /** move.origin_returned_move_id is set. */
  readonly hasOriginReturnedMove: boolean;
  /** move.location_id._is_outgoing(). */
  readonly locationIsOutgoing: boolean;
  /** move.picking_id.return_id is set. */
  readonly pickingHasReturn: boolean;
}

export interface QtyDeliveredInput {
  readonly qtyDeliveredMethod: string;
  readonly lineUom: UomRef;
  readonly digits: number;
  /** line.product_uom_qty, used by the incoming skip condition. */
  readonly productUomQty: number;
  readonly outgoingMoves: readonly DeliveredMove[];
  readonly incomingMoves: readonly DeliveredMove[];
  /** delivered_qties[line] from sale's super(). */
  readonly baseQty: number;
}

/**
 * _prepare_qty_delivered (sale_order_line.py:185-210): only stock-move lines
 * are extended; done outgoing moves add their quantity in the line UoM
 * (HALF-UP) and done incoming moves subtract it. An unlinked incoming move
 * that is not a return from a customer is skipped for a positive ordered
 * quantity unless its picking is a return. The sudo for a cross-company
 * warehouse changes access, not the arithmetic.
 */
export function computeQtyDelivered(input: QtyDeliveredInput): number {
  if (input.qtyDeliveredMethod !== CONSU_QTY_DELIVERED_METHOD) return input.baseQty;
  const converted = (move: DeliveredMove): number =>
    computeQuantityProductUom({
      quantity: move.quantity,
      uom: move.uom,
      productUom: input.lineUom,
      digits: input.digits,
    });
  let qty = 0;
  for (const move of input.outgoingMoves) {
    if (move.state !== 'done') continue;
    qty += converted(move);
  }
  for (const move of input.incomingMoves) {
    const skipsUnlinkedNonReturn =
      !move.hasOriginReturnedMove &&
      !move.locationIsOutgoing &&
      input.productUomQty > 0 &&
      !move.pickingHasReturn;
    if (move.state !== 'done' || skipsUnlinkedNonReturn) continue;
    qty -= converted(move);
  }
  return input.baseQty + qty;
}

// ---------------------------------------------------------------------------
// _compute_invoice_status (:212-238)
// ---------------------------------------------------------------------------

export interface SaleLineInvoiceStatusInput {
  readonly state: string;
  /** The status sale's super() computed for the line. */
  readonly invoiceStatus: SaleInvoiceStatus;
  /** line.product_id.type. */
  readonly productType: string;
  readonly invoicePolicy: string;
  /** The states of line.move_ids. */
  readonly moveStates: readonly string[];
  readonly qtyDelivered: number;
  /** Product Unit decimal precision. */
  readonly digits: number;
}

/**
 * _compute_invoice_status (sale_order_line.py:212-238): a confirmed
 * delivery-policy consu/product line with moves all done or cancelled (at
 * least one done) and a non-zero delivered quantity is fully invoiced even
 * when only partially delivered - the weighted-products case.
 */
export function computeSaleLineInvoiceStatus(input: SaleLineInvoiceStatusInput): SaleInvoiceStatus {
  const allSettled = input.moveStates.every((state) => state === 'done' || state === 'cancel');
  const atLeastOneDone = input.moveStates.some((state) => state === 'done');
  if (
    input.state === 'sale' &&
    input.invoiceStatus === 'no' &&
    (input.productType === 'consu' || input.productType === 'product') &&
    input.invoicePolicy === 'delivery' &&
    input.moveStates.length > 0 &&
    allSettled &&
    atLeastOneDone &&
    !isZeroProductUnit(input.qtyDelivered, input.digits)
  ) {
    return 'invoiced';
  }
  return input.invoiceStatus;
}

// ---------------------------------------------------------------------------
// _compute_product_updatable (:259-263)
// ---------------------------------------------------------------------------

/**
 * _compute_product_updatable (sale_order_line.py:259-263): a line with a
 * non-cancelled move can no longer change its product.
 */
export function computeProductUpdatable(
  hasNonCancelMove: boolean,
  currentUpdatable: boolean,
): boolean {
  return hasNonCancelMove ? false : currentUpdatable;
}
