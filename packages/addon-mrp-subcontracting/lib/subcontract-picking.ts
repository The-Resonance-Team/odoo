// Pure port of Odoo 20 mrp_subcontracting stock.picking behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_picking.py (pinned
// 67611077d3ee). Pickings, references and MO creation are ORM; these helpers
// take plain values and return decisions and value dictionaries.

const DAY_MS = 24 * 60 * 60 * 1000;

/** _compute_show_subcontracting_details_visible (stock_picking.py:22-26). */
export function anySubcontractMoveShowsDetails(moveFlags: readonly boolean[]): boolean {
  return moveFlags.some(Boolean);
}

export interface LocationDestInput {
  readonly pickingTypeId: bigint;
  readonly resupplyTypeId: bigint | null;
  /** picking.partner_id.property_stock_subcontractor, or null. */
  readonly partnerSubcontractorLocationId: bigint | null;
  readonly baseLocationDestId: bigint | null;
}

/**
 * _compute_location_dest_id (stock_picking.py:28-38): a subcontractor
 * resupply transfer is destined to the partner's subcontracting location.
 */
export function computeSubcontractLocationDest(input: LocationDestInput): bigint | null {
  if (
    input.resupplyTypeId !== null &&
    input.pickingTypeId === input.resupplyTypeId &&
    input.partnerSubcontractorLocationId !== null
  ) {
    return input.partnerSubcontractorLocationId;
  }
  return input.baseLocationDestId;
}

export interface MoveTrackingRef {
  readonly isSubcontract: boolean;
  readonly tracking: string;
}

/** _compute_show_lots_text (stock_picking.py:40-45): tracked subcontract moves hide the lot text. */
export function shouldHideLotsText(base: boolean, moves: readonly MoveTrackingRef[]): boolean {
  const hasTrackedSubcontract = moves.some(
    (move) => move.isSubcontract && (move.tracking === 'lot' || move.tracking === 'serial'),
  );
  return hasTrackedSubcontract ? false : base;
}

export interface ReturnMoveDefaultsInput {
  readonly isSubcontract: boolean;
  readonly partnerSubcontractorLocationId: bigint | null;
  readonly baseLocationDestId: bigint | null;
}

export interface ReturnMoveDefaults {
  readonly locationDestId: bigint | null;
  readonly isSubcontract: false;
}

/**
 * _prepare_return_move_default_values (stock_picking.py:47-52): a returned
 * subcontract receipt is destined to the subcontractor location and the
 * return move itself is not a subcontract receipt.
 */
export function prepareReturnMoveDefaults(input: ReturnMoveDefaultsInput): ReturnMoveDefaults {
  return {
    locationDestId: input.isSubcontract
      ? input.partnerSubcontractorLocationId
      : input.baseLocationDestId,
    isSubcontract: false,
  };
}

export interface ReturnPickingDefaultsInput {
  readonly allMovesSubcontractAndPositive: boolean;
  readonly partnerSubcontractorLocationId: bigint | null;
  readonly baseLocationDestId: bigint | null;
}

/** _prepare_return_picking_default_values (stock_picking.py:54-58). */
export function prepareReturnPickingDefaults(input: ReturnPickingDefaultsInput): bigint | null {
  return input.allMovesSubcontractAndPositive
    ? input.partnerSubcontractorLocationId
    : input.baseLocationDestId;
}

export interface IsSubcontractPickingInput {
  readonly pickingTypeCode: string;
  readonly moveIsSubcontract: readonly boolean[];
}

/** _is_subcontract (stock_picking.py:101-104): an incoming picking with a subcontract move. */
export function isSubcontractPicking(input: IsSubcontractPickingInput): boolean {
  return input.pickingTypeCode === 'incoming' && input.moveIsSubcontract.some(Boolean);
}

export interface WarehousePickInput {
  readonly moveWarehouseId: bigint | null;
  readonly pickingTypeWarehouseId: bigint | null;
  readonly destPickingTypeWarehouseId: bigint | null;
}

/**
 * _get_warehouse (stock_picking.py:110-111): the move warehouse, else the
 * picking type's, else the destination picking type's.
 */
export function pickWarehouse(input: WarehousePickInput): bigint | null {
  return input.moveWarehouseId ?? input.pickingTypeWarehouseId ?? input.destPickingTypeWarehouseId;
}

export interface PrepareSubcontractMoValsInput {
  readonly companyId: bigint;
  /** picking.partner_id.commercial_partner_id. */
  readonly subcontractorId: bigint;
  readonly pickingId: bigint;
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly bomId: bigint;
  readonly subcontractingLocationId: bigint;
  readonly productUomQty: number;
  readonly quantity: number;
  readonly pickingTypeId: bigint;
  readonly date: Date;
  /** bom.produce_delay, in days. */
  readonly produceDelayDays: number;
  readonly origin: string;
  /** The picking's existing stock.reference ids. */
  readonly referenceIds: readonly bigint[];
  readonly moveId: bigint;
}

export interface SubcontractMoVals {
  readonly companyId: bigint;
  readonly subcontractorId: bigint;
  readonly pickingIds: readonly bigint[];
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly bomId: bigint;
  readonly locationSrcId: bigint;
  readonly locationDestId: bigint;
  readonly productQty: number;
  readonly pickingTypeId: bigint;
  readonly dateStart: Date;
  readonly origin: string;
  readonly referenceIds: readonly bigint[];
  /** The stock.reference to create first when the picking has none. */
  readonly newReference: { readonly name: string; readonly moveId: bigint } | null;
}

/**
 * _prepare_subcontract_mo_vals (stock_picking.py:113-146): the values of the
 * subcontracting MO, with the start date set back by the BoM produce delay.
 */
export function prepareSubcontractMoVals(input: PrepareSubcontractMoValsInput): SubcontractMoVals {
  return {
    companyId: input.companyId,
    subcontractorId: input.subcontractorId,
    pickingIds: [input.pickingId],
    productId: input.productId,
    uomId: input.uomId,
    bomId: input.bomId,
    locationSrcId: input.subcontractingLocationId,
    locationDestId: input.subcontractingLocationId,
    productQty: input.productUomQty || input.quantity,
    pickingTypeId: input.pickingTypeId,
    dateStart: new Date(input.date.getTime() - input.produceDelayDays * DAY_MS),
    origin: input.origin,
    referenceIds: input.referenceIds,
    newReference:
      input.referenceIds.length === 0 ? { name: input.origin, moveId: input.moveId } : null,
  };
}

export interface ConfirmationCtxInput {
  readonly isSubcontract: boolean;
  /** The cancel_backorder context, true by default. */
  readonly cancelBackorder: boolean;
}

/** _get_subcontract_mo_confirmation_ctx (stock_picking.py:148-153). */
export function getSubcontractMoConfirmationCtx(input: ConfirmationCtxInput): {
  readonly noProcurement?: true;
} {
  return input.isSubcontract && !input.cancelBackorder ? { noProcurement: true } : {};
}

export interface SubcontractDetailsActionPlan {
  readonly context: { readonly mrpSubcontracting: true; readonly noBreadcrumbs?: false };
  readonly target: 'current';
  readonly kind: 'list' | 'form' | 'empty';
  readonly productionIds: readonly bigint[];
}

/**
 * action_show_subcontract_details (stock_move.py:101-129, stock_picking.py:72-99):
 * several productions open a list, one or none open a form; the picking action
 * returns nothing without productions while the move action still opens an
 * empty form. Portal users get a portal form and breadcrumbs.
 */
export function planSubcontractDetailsAction(
  productionIds: readonly bigint[],
  isPortal: boolean,
): SubcontractDetailsActionPlan {
  const context = isPortal
    ? { mrpSubcontracting: true as const, noBreadcrumbs: false as const }
    : { mrpSubcontracting: true as const };
  return {
    context,
    target: 'current',
    kind: productionIds.length > 1 ? 'list' : productionIds.length === 1 ? 'form' : 'empty',
    productionIds,
  };
}

export interface ProductionDoneDatesInput {
  /** picking.move_line_ids.date. */
  readonly moveLineDates: readonly Date[];
  readonly hasProductionMoves: boolean;
}

/**
 * _action_done (stock_picking.py:60-70): the production moves are dated one
 * second before the earliest picking move line. Returns null when there is
 * nothing to date.
 */
export function productionMoveDate(input: ProductionDoneDatesInput): Date | null {
  if (!input.hasProductionMoves || input.moveLineDates.length === 0) return null;
  const earliest = Math.min(...input.moveLineDates.map((date) => date.getTime()));
  return new Date(earliest - 1000);
}
