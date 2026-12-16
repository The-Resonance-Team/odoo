// Pure ports of the Odoo 20 sale_stock extensions of sale.order.line that
// deal with stock moves and procurement. Source:
// odoo-old/addons/sale_stock/models/sale_order_line.py (pinned
// 67611077d3ee). Recordsets, searches, writes and the procurement run stay in
// the caller.

import { computeQuantityProductUom } from '@odoo/addon-stock';
import { compareProductUnit } from '@odoo/addon-uom';

import type { UomRef } from './sale-order-line';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// _inverse_customer_lead (:265-269)
// ---------------------------------------------------------------------------

/**
 * _inverse_customer_lead (sale_order_line.py:265-269): the deadline of the
 * related moves is the order date plus the customer lead in days. Odoo only
 * runs it for a confirmed line without a commitment date; the write is the
 * caller's.
 */
export function computeCustomerLeadDeadline(dateOrder: Date, customerLead: number): Date {
  return new Date(dateOrder.getTime() + customerLead * MILLISECONDS_PER_DAY);
}

// ---------------------------------------------------------------------------
// _prepare_procurement_values (:271-299), the deadline part
// ---------------------------------------------------------------------------

export interface ProcurementDateInput {
  /** order_id.commitment_date. */
  readonly commitmentDate: Date | null;
  /** line._expected_date(). */
  readonly lineExpectedDate: Date;
  /** order_id.expected_date. */
  readonly orderExpectedDate: Date | null;
  readonly pickingPolicy: string;
  /** company_id.security_lead, in days. */
  readonly securityLead: number;
}

export interface ProcurementDates {
  readonly dateDeadline: Date | null;
  readonly datePlanned: Date | null;
}

/**
 * _prepare_procurement_values (sale_order_line.py:271-299): the commitment
 * date wins; otherwise a "when all products are ready" policy takes the order
 * expected date and any other policy the line expected date. The planned date
 * is the deadline minus the company security lead. Odoo would fail on a false
 * deadline; null is returned instead.
 */
export function computeProcurementDates(input: ProcurementDateInput): ProcurementDates {
  const dateDeadline =
    input.commitmentDate ??
    (input.pickingPolicy === 'one' ? input.orderExpectedDate : input.lineExpectedDate);
  if (dateDeadline === null) return { dateDeadline: null, datePlanned: null };
  return {
    dateDeadline,
    datePlanned: new Date(dateDeadline.getTime() - input.securityLead * MILLISECONDS_PER_DAY),
  };
}

// ---------------------------------------------------------------------------
// _get_qty_procurement (:306-316)
// ---------------------------------------------------------------------------

export interface ProcurementMove {
  readonly state: string;
  /** move.quantity, in the move UoM. */
  readonly quantity: number;
  /** move.product_uom_qty, in the move UoM. */
  readonly productUomQty: number;
  readonly uom: UomRef;
}

export interface QtyProcurementInput {
  readonly outgoingMoves: readonly ProcurementMove[];
  readonly incomingMoves: readonly ProcurementMove[];
  /** line.product_uom_id. */
  readonly lineUom: UomRef;
  /** Product Unit decimal precision. */
  readonly digits: number;
}

/**
 * _get_qty_procurement (sale_order_line.py:306-316): a done move procures its
 * moved quantity, any other move its demanded quantity; outgoing moves add in
 * the line UoM and incoming moves subtract. The UoM conversion is HALF-UP.
 * previous_product_uom_qty is not read by this version.
 */
export function computeQtyProcurement(input: QtyProcurementInput): number {
  const quantityInLineUom = (move: ProcurementMove): number =>
    computeQuantityProductUom({
      quantity: move.state === 'done' ? move.quantity : move.productUomQty,
      uom: move.uom,
      productUom: input.lineUom,
      digits: input.digits,
    });
  let qty = 0;
  for (const move of input.outgoingMoves) qty += quantityInLineUom(move);
  for (const move of input.incomingMoves) qty -= quantityInLineUom(move);
  return qty;
}

// ---------------------------------------------------------------------------
// _get_outgoing_incoming_moves (:318-362)
// ---------------------------------------------------------------------------

export interface LocationFacts {
  /** stock.location.usage. */
  readonly usage: string;
  /** _child_of(stock.stock_location_inter_company), for stock_location._is_outgoing. */
  readonly intercompanyTransit?: boolean;
  /** Whether the location has no company, for stock_move._is_incoming/_is_outgoing. */
  readonly hasCompany?: boolean;
}

export interface SaleMoveFacts {
  readonly id: bigint;
  readonly state: string;
  /** move.product_id == line.product_id. */
  readonly productMatches: boolean;
  readonly warehouseId: bigint | null;
  readonly ruleId: bigint | null;
  readonly location: LocationFacts;
  readonly locationDest: LocationFacts;
  /** move.forecasted_location_id, null when unset. */
  readonly forecastedLocation: LocationFacts | null;
  readonly toRefund: boolean;
  readonly originReturnedMoveId: bigint | null;
  readonly isDropshipped: boolean;
  readonly isDropshippedReturned: boolean;
  /** move._is_return(): odd position in the return chain. */
  readonly isReturn: boolean;
  /** move.date. */
  readonly date: Date;
}

export interface ClassifyMovesInput {
  readonly moves: readonly SaleMoveFacts[];
  /** Defaults to true, Odoo's old strictly-delivered behavior. */
  readonly strict?: boolean;
  /** Context accrual_entry_date; moves after it are ignored. */
  readonly accrualEntryDate?: Date | null;
}

export interface ClassifiedMoves {
  readonly outgoingIds: readonly bigint[];
  readonly incomingIds: readonly bigint[];
  /** The rules that started each move chain, computed for non-strict mode. */
  readonly triggeringRuleIds: readonly bigint[];
}

/** stock_location._is_outgoing: a customer location or the intercompany transit tree. */
function isOutgoingLocation(location: LocationFacts): boolean {
  return location.usage === 'customer' || (location.intercompanyTransit ?? false);
}

/** stock_move._is_incoming: a customer/supplier source or a company-less transit. */
function isIncomingMove(move: SaleMoveFacts): boolean {
  return (
    move.location.usage === 'customer' ||
    move.location.usage === 'supplier' ||
    (move.location.usage === 'transit' && !(move.location.hasCompany ?? true))
  );
}

function byId(left: SaleMoveFacts, right: SaleMoveFacts): number {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

/**
 * _get_outgoing_incoming_moves (sale_order_line.py:318-362): moves to
 * inventory locations and moves of another product are ignored. In non-strict
 * mode the triggering rule of each move chain is the first rule seen per
 * warehouse in id order, a rule without warehouse only starting a chain when
 * no chain exists yet. Cancelled moves and moves after the accrual date are
 * ignored. A move whose destination is outgoing (strict) or whose triggering
 * rule leads to an outgoing destination (non-strict) is outgoing, unless it is
 * a dropship return that is not a shipment; a returned move only counts when
 * it is refunded. A refund move entering the company is incoming. Intercompany
 * transit to intercompany transit counts as both a dropship and its return.
 */
export function classifyOutgoingIncomingMoves(input: ClassifyMovesInput): ClassifiedMoves {
  const strict = input.strict ?? true;
  const moves = input.moves.filter(
    (move) => move.locationDest.usage !== 'inventory' && move.productMatches,
  );

  const triggeringRuleIds: bigint[] = [];
  if (!strict && moves.length > 0) {
    const seenWarehouseIds = new Set<bigint | null>();
    for (const move of [...moves].sort(byId)) {
      if (
        !seenWarehouseIds.has(move.warehouseId) &&
        move.ruleId !== null &&
        (move.warehouseId !== null || triggeringRuleIds.length === 0)
      ) {
        triggeringRuleIds.push(move.ruleId);
        seenWarehouseIds.add(move.warehouseId);
      }
    }
  }

  const accrualTime = input.accrualEntryDate?.getTime() ?? null;
  const candidates = moves.filter(
    (move) =>
      move.state !== 'cancel' && (accrualTime === null || move.date.getTime() <= accrualTime),
  );

  const outgoingIds: bigint[] = [];
  const incomingIds: bigint[] = [];
  for (const move of candidates) {
    const destOrForecast = move.forecastedLocation ?? move.locationDest;
    const startsChain = move.ruleId !== null && triggeringRuleIds.includes(move.ruleId);
    const notDropshipReturn = !move.isDropshippedReturned || (move.isDropshipped && !move.isReturn);
    const outgoingBranch =
      notDropshipReturn &&
      ((strict && isOutgoingLocation(move.locationDest)) ||
        (!strict && startsChain && isOutgoingLocation(destOrForecast)));
    if (outgoingBranch) {
      if (move.originReturnedMoveId === null || move.toRefund) outgoingIds.push(move.id);
    } else if (
      move.toRefund &&
      ((strict && isIncomingMove(move)) ||
        isOutgoingLocation(move.location) ||
        (!strict && startsChain && destOrForecast.usage === 'internal'))
    ) {
      incomingIds.push(move.id);
    }
  }
  return { outgoingIds, incomingIds, triggeringRuleIds };
}

// ---------------------------------------------------------------------------
// _update_line_quantity (:420-427), _is_returnable (:442-450) and
// has_valued_move_ids (:452-453)
// ---------------------------------------------------------------------------

export interface LineQuantityUpdateInput {
  readonly productType: string;
  /** max(qty_delivered) over the consu lines; null when there is no such line. */
  readonly maxDeliveredQty: number | null;
  readonly newProductUomQty: number;
  /** Product Unit decimal precision. */
  readonly digits: number;
}

/**
 * _update_line_quantity (sale_order_line.py:420-427): returns true when Odoo
 * raises because the ordered quantity of a consu line would drop below the
 * maximum delivered quantity. The caller raises the UserError.
 */
export function isLineQuantityBelowDelivered(input: LineQuantityUpdateInput): boolean {
  return (
    input.productType === 'consu' &&
    input.maxDeliveredQty !== null &&
    compareProductUnit(input.newProductUomQty, input.maxDeliveredQty, input.digits) === -1
  );
}

export interface ReturnableLineInput {
  /** line.product_type. */
  readonly productType: string;
  /** line._is_product_line(). */
  readonly isProductLine: boolean;
  readonly hasValuedMoveIds: boolean;
  readonly hasComboItem: boolean;
}

/** _is_returnable (sale_order_line.py:442-450): a consumable product line with valued moves and no combo item. */
export function isReturnable(input: ReturnableLineInput): boolean {
  return (
    input.productType === 'consu' &&
    input.isProductLine &&
    input.hasValuedMoveIds &&
    !input.hasComboItem
  );
}

/** has_valued_move_ids (sale_order_line.py:452-453): any move past draft or cancel. */
export function hasValuedMoveIds(moveStates: readonly string[]): boolean {
  return moveStates.some((state) => state !== 'cancel' && state !== 'draft');
}
