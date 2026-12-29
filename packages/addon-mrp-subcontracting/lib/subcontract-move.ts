// Pure port of Odoo 20 mrp_subcontracting stock.move behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_move.py (pinned
// 67611077d3ee). Recordsets, UoM comparisons and ORM writes stay with the
// caller: these helpers take plain values and return decisions and plans.

export interface SubcontractingDetailsVisibilityInput {
  readonly isSubcontract: boolean;
  readonly hasMoveLines: boolean;
  /** move.uom_id.is_zero(move.quantity), caller-resolved. */
  readonly isQuantityZero: boolean;
  /** mrp.production.state of the moves' subcontract productions. */
  readonly productionStates: readonly string[];
}

/**
 * _compute_show_subcontracting_details_visible (stock_move.py:21-33): the
 * button is visible on a subcontract receipt with move lines, a non-zero
 * quantity and at least one non-cancelled production.
 */
export function isShowSubcontractingDetailsVisible(
  input: SubcontractingDetailsVisibilityInput,
): boolean {
  if (!input.isSubcontract) return false;
  if (!input.hasMoveLines || input.isQuantityZero) return false;
  return input.productionStates.some((state) => state !== 'cancel');
}

export interface ShowInfoInput {
  readonly isSubcontract: boolean;
  readonly showLotsText: boolean;
  readonly showLotsM2o: boolean;
}

export interface ShowInfo {
  readonly showLotsText: boolean;
  readonly showLotsM2o: boolean;
}

/**
 * _compute_show_info (stock_move.py:35-41): a subcontract receipt with a lot
 * text shows a many2one lot selector instead.
 */
export function computeShowInfo(input: ShowInfoInput): ShowInfo {
  if (!(input.isSubcontract && input.showLotsText)) {
    return { showLotsText: input.showLotsText, showLotsM2o: input.showLotsM2o };
  }
  return { showLotsText: false, showLotsM2o: true };
}

/**
 * _compute_is_quantity_done_editable (stock_move.py:43-51): on a subcontract
 * receipt the done quantity is editable unless the product is tracked.
 */
export function computeIsQuantityDoneEditable(
  isSubcontract: boolean,
  hasTracking: string,
  base: boolean,
): boolean {
  if (!isSubcontract) return base;
  return hasTracking !== 'lot' && hasTracking !== 'serial';
}

export interface CopyLocationInput {
  readonly isSubcontract: boolean;
  /** 'location_id' is in the copy defaults. */
  readonly hasLocationInDefault: boolean;
  readonly pickingLocationId: bigint | null;
  readonly baseLocationId: bigint | null;
}

/**
 * copy_data (stock_move.py:53-61): a copied subcontract receipt keeps the
 * picking's source location unless the defaults set one.
 */
export function copyLocationId(input: CopyLocationInput): bigint | null {
  if (input.hasLocationInDefault || !input.isSubcontract) return input.baseLocationId;
  return input.pickingLocationId;
}

export interface OrigProductionRef {
  readonly id: bigint;
  readonly state: string;
}

export interface DatePropagationMove {
  readonly date: Date;
  readonly state: string;
  readonly isSubcontract: boolean;
  /** move_orig_ids.production_id. */
  readonly origProductions: readonly OrigProductionRef[];
}

export interface DatePropagationPlan {
  readonly productionIds: readonly bigint[];
  readonly date: Date;
}

/**
 * The date branch of `write` (stock_move.py:63-79): a date change on a
 * non-done subcontract receipt moves the linked, still open productions to it.
 */
export function planDatePropagation(moves: readonly DatePropagationMove[]): DatePropagationPlan[] {
  const plans: DatePropagationPlan[] = [];
  for (const move of moves) {
    if (move.state === 'done' || move.state === 'cancel' || !move.isSubcontract) continue;
    const productionIds: bigint[] = [];
    for (const production of move.origProductions) {
      if (production.state === 'done' || production.state === 'cancel') continue;
      if (!productionIds.includes(production.id)) productionIds.push(production.id);
    }
    if (productionIds.length > 0) plans.push({ productionIds, date: move.date });
  }
  return plans;
}

export interface CancelPlanMove {
  readonly isSubcontract: boolean;
  /** move_orig_ids.production_id. */
  readonly origProductions: readonly OrigProductionRef[];
}

/**
 * _action_cancel (stock_move.py:131-148): cancelling a subcontract receipt
 * cancels its still open productions, except the ones already being processed
 * by the moves in the moves_todo context. Returns the ordered production ids.
 */
export function planCancelSubcontractProductions(
  moves: readonly CancelPlanMove[],
  movesTodoProductionIds: readonly bigint[] | null,
): bigint[] {
  const excluded = new Set(movesTodoProductionIds ?? []);
  const ids: bigint[] = [];
  for (const move of moves) {
    if (!move.isSubcontract) continue;
    for (const production of move.origProductions) {
      if (production.state === 'done' || production.state === 'cancel') continue;
      if (excluded.has(production.id) || ids.includes(production.id)) continue;
      ids.push(production.id);
    }
  }
  return ids;
}

/** _should_bypass_reservation (stock_move.py:185-190): a subcontract move ignores the reservation. */
export function shouldBypassReservation(base: boolean, isSubcontract: boolean): boolean {
  return base || isSubcontract;
}

/** _should_count_for_quantity_received (stock_move.py:196-198). */
export function shouldCountForQuantityReceived(
  base: boolean,
  isSubcontract: boolean,
  locationIsSubcontract: boolean,
): boolean {
  return base || isSubcontract || locationIsSubcontract;
}

export interface SubcontractorAccessInput {
  readonly isPortal: boolean;
  readonly isSuperuser: boolean;
  /** The written state, or null when not written. */
  readonly state: string | null;
  /** The context's default_state, or null. */
  readonly defaultState: string | null;
}

/**
 * _check_access_if_subcontractor (stock_move.py:200-203): a portal user may
 * not create or write a done move. Returns the error code, or null.
 */
export function checkSubcontractorMoveState(
  input: SubcontractorAccessInput,
): 'portal-done-state' | null {
  if (!input.isPortal || input.isSuperuser) return null;
  if (input.state === 'done' || input.defaultState === 'done') return 'portal-done-state';
  return null;
}

export interface SubcontractReturnInput {
  readonly isSubcontract: boolean;
  readonly originReturnedIsSubcontract: boolean;
  readonly locationDestId: bigint | null;
  /** picking.partner_id.property_stock_subcontractor, or null. */
  readonly partnerSubcontractorLocationId: bigint | null;
}

/**
 * _is_subcontract_return (stock_move.py:205-212): a non-subcontract return of
 * a subcontract receipt, whose destination is the partner's subcontracting
 * location.
 */
export function isSubcontractReturn(input: SubcontractReturnInput): boolean {
  return (
    !input.isSubcontract &&
    input.originReturnedIsSubcontract &&
    input.locationDestId === input.partnerSubcontractorLocationId
  );
}

/** _can_create_lot (stock_move.py:214-215): the forced lot many2one allows it. */
export function canCreateLot(base: boolean, forceLotM2o: boolean): boolean {
  return base || forceLotM2o;
}

export interface RawMovePartnerInput {
  /** raw_material_production_id.subcontractor_id, or null. */
  readonly subcontractorId: bigint | null;
  /** rule_id.route_id, or null. */
  readonly ruleRouteId: bigint | null;
  /** The resupply subcontractor MTO route, or null when not found. */
  readonly resupplyRouteId: bigint | null;
  readonly basePartnerId: bigint | null;
}

/**
 * _get_partner_id (stock_move.py:249-254): a raw move of a subcontracted MO
 * on the resupply route belongs to the subcontractor.
 */
export function getRawMovePartnerId(input: RawMovePartnerInput): bigint | null {
  if (
    input.subcontractorId !== null &&
    input.resupplyRouteId !== null &&
    input.ruleRouteId === input.resupplyRouteId
  ) {
    return input.subcontractorId;
  }
  return input.basePartnerId;
}

/** _get_production_assignation_domain (stock_move.py:256-259): the domain is emptied for a subcontract destination. */
export function shouldClearProductionAssignationDomain(
  moveDestRawMaterialProductionSubcontractorId: bigint | null,
): boolean {
  return moveDestRawMaterialProductionSubcontractorId !== null;
}

/** _should_use_production_origin (stock_move.py:261-266). */
export function shouldUseProductionOrigin(
  rawMaterialProductionSubcontractorId: bigint | null,
  base: boolean,
): boolean {
  return rawMaterialProductionSubcontractorId !== null ? false : base;
}

/** _generate_serial_numbers (stock_move.py:270-273): a subcontract move forces the lot many2one. */
export function generateSerialNumbersContext(isSubcontract: boolean): {
  readonly forceLotM2o?: true;
} {
  return isSubcontract ? { forceLotM2o: true } : {};
}
