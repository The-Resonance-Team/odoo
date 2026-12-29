// Pure ports of Odoo 20 repair.order decisions (addons/repair/models/repair.py).
// The ORM compute wiring, stock/sale/invoice side effects and actions stay out
// of scope; this module only expresses the decisions those methods make.
//
// Sources (pinned odoo-old 67611077d3ee):
//   models/repair.py: MAP_REPAIR_TO_PICKING_LOCATIONS, selection/default fields,
//   _compute_can_create_sale_or_invoice, _compute_validate_button_style,
//   _compute_has_uncomplete_moves, _compute_unreserve_visible,
//   _compute_product_qty, _compute_parts_availability,
//   _compute_availability_boolean (decision), _compute_picking_type_visible,
//   action_validate negative-qty guard, action_repair_cancel guard,
//   action_repair_end guard, action_repair_done preconditions,
//   _get_location, _get_sale_order_values, _create_sale_order guards.

export const MAP_REPAIR_TO_PICKING_LOCATIONS = {
  location_id: 'default_location_src_id',
  location_dest_id: 'default_location_dest_id',
  parts_location_id: 'default_remove_location_dest_id',
  recycle_location_id: 'default_recycle_location_dest_id',
} as const;

export type RepairLocationField = keyof typeof MAP_REPAIR_TO_PICKING_LOCATIONS;

/** _get_location (:678-679): map a repair location field to picking type field. */
export function getRepairLocationField(field: RepairLocationField): string {
  return MAP_REPAIR_TO_PICKING_LOCATIONS[field];
}

export const REPAIR_OPERATION_CODE = 'repair_operation';

export const REPAIR_STATE_SELECTION = [
  ['draft', 'New'],
  ['confirmed', 'Confirmed'],
  ['done', 'Done'],
  ['cancel', 'Cancelled'],
] as const;

export type RepairState = (typeof REPAIR_STATE_SELECTION)[number][0];

export const REPAIR_PRIORITY_SELECTION = [
  ['0', 'Normal'],
  ['1', 'Urgent'],
] as const;

export const REPAIR_SEARCH_DATE_CATEGORIES = [
  'before',
  'yesterday',
  'today',
  'day_1',
  'day_2',
  'after',
] as const;

export interface RepairMoveInput {
  readonly invoiceLineCount: number;
  readonly quantity: number;
  readonly productUomQty: number;
  readonly forecastAvailability?: number;
  readonly forecastExpectedDate?: string | null;
  readonly picked?: boolean;
  readonly state?: string;
  readonly hasMoveLineQuantity?: boolean;
}

export interface RepairOrderInput {
  readonly partnerId: bigint | null;
  readonly saleOrderId: bigint | null;
  readonly state: RepairState;
  readonly invoiceStates: readonly string[];
  readonly moves: readonly RepairMoveInput[];
  readonly serviceLineInvoiceLineCount: readonly number[];
}

export type RepairValidateButtonStyle = 'primary' | 'secondary' | 'invisible';

/** _compute_can_create_sale_or_invoice (:260-277). */
export function computeCanCreateSaleOrInvoice(input: RepairOrderInput): boolean {
  return (
    input.partnerId !== null &&
    input.invoiceStates.length === 0 &&
    input.saleOrderId === null &&
    input.state !== 'cancel'
  );
}

/** _compute_can_create_sale_or_invoice extra invoice (:269-277). */
export function computeCanCreateExtraInvoice(input: RepairOrderInput): boolean {
  return (
    input.partnerId !== null &&
    input.invoiceStates.length > 0 &&
    input.invoiceStates.every((state) => state === 'posted') &&
    input.saleOrderId === null &&
    (input.moves.some((m) => m.invoiceLineCount === 0) ||
      input.serviceLineInvoiceLineCount.some((count) => count === 0))
  );
}

/** _compute_validate_button_style (:387-395). */
export function computeValidateButtonStyle(state: RepairState): RepairValidateButtonStyle {
  if (state === 'cancel' || state === 'done' || state === 'draft') return 'invisible';
  if (state === 'confirmed') return 'primary';
  return 'secondary';
}

/** _compute_has_uncomplete_moves (:361-365). */
export function hasUncompleteMoves(moves: readonly RepairMoveInput[]): boolean {
  return moves.some((move) => move.quantity < move.productUomQty);
}

/** _compute_unreserve_visible / reserve_visible (:367-377). */
export function computeReserveVisibility(input: {
  readonly state: RepairState;
  readonly moves: readonly RepairMoveInput[];
}): { readonly unreserveVisible: boolean; readonly reserveVisible: boolean } {
  const unreserveVisible =
    input.state === 'confirmed' &&
    input.moves.some((m) => (m.hasMoveLineQuantity ?? false) === true);
  const reserveVisible =
    input.state === 'confirmed' &&
    input.moves.some(
      (m) =>
        !(m.picked ?? false) &&
        m.productUomQty > 0 &&
        (m.state === 'confirmed' || m.state === 'partially_available'),
    );
  return { unreserveVisible, reserveVisible };
}

/** action_validate guard (:643-647). */
export function hasNegativeMoveQty(qties: readonly number[]): boolean {
  return qties.some((qty) => qty < 0);
}

/** action_repair_cancel guard (:519-523). */
export function canCancelRepair(state: RepairState): boolean {
  return state !== 'done';
}

/** action_repair_end guard (:620-623). */
export function isRepairEndAllowed(state: RepairState): boolean {
  return state === 'confirmed';
}

/** action_repair_done: all moves unpicked => pick them (:567-569). */
export function shouldPickMovesOnEnd(pickedFlags: readonly boolean[]): boolean {
  return pickedFlags.length > 0 && pickedFlags.every((picked) => !picked);
}

/** action_repair_done serial/lot requirement (:580-585). */
export function needsLotForRepairProduct(input: {
  readonly tracking: string | null;
  readonly lotId: bigint | null;
}): boolean {
  return (input.tracking === 'lot' || input.tracking === 'serial') && input.lotId === null;
}

/** _compute_picking_type_visible (:226-233). */
export function computePickingTypeVisible(repairPickingTypeCount: number): boolean {
  return repairPickingTypeCount > 1;
}

export interface SaleOrderValuesInput {
  readonly companyId: bigint;
  readonly partnerId: bigint;
  readonly warehouseId: bigint | null;
  readonly repairId: bigint;
  readonly name: string;
}

/** _get_sale_order_values (:730-738). */
export function computeSaleOrderValues(input: SaleOrderValuesInput): {
  readonly company_id: bigint;
  readonly partner_id: bigint;
  readonly warehouse_id: bigint | null;
  readonly repair_order_ids: readonly [string, bigint];
  readonly origin: string;
} {
  return {
    company_id: input.companyId,
    partner_id: input.partnerId,
    warehouse_id: input.warehouseId,
    repair_order_ids: ['link', input.repairId],
    origin: input.name,
  };
}

export type SaleOrderGuardResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: 'already_linked' | 'missing_partner';
      readonly names: readonly string[];
    };

/** _create_sale_order guards (:740-765). */
export function guardCreateSaleOrder(
  repairs: readonly {
    readonly name: string;
    readonly saleOrderId: bigint | null;
    readonly partnerId: bigint | null;
  }[],
): SaleOrderGuardResult {
  const linked = repairs.filter((r) => r.saleOrderId !== null);
  if (linked.length > 0) {
    return { ok: false, code: 'already_linked', names: linked.map((r) => r.name) };
  }
  const missingPartner = repairs.filter((r) => r.partnerId === null);
  if (missingPartner.length > 0) {
    return { ok: false, code: 'missing_partner', names: missingPartner.map((r) => r.name) };
  }
  return { ok: true };
}

export type RepairAvailabilityState = 'available' | 'expected' | 'late' | null;

/**
 * Core of _compute_parts_availability / _compute_availability_boolean (:318-360).
 * The caller supplies forecast data already resolved (Odoo uses
 * forecast_availability and forecast_expected_date on moves). Dates are
 * compared as ISO strings by lexical order like Odoo datetimes in this context.
 */
export function computePartsAvailability(input: {
  readonly state: RepairState;
  readonly scheduleDate: string | null;
  readonly moves: readonly {
    readonly forecastAvailability: number;
    readonly productQty: number;
    readonly forecastExpectedDate: string | null;
  }[];
}): {
  readonly partsAvailabilityState: RepairAvailabilityState;
  readonly isPartsAvailable: boolean;
  readonly isPartsLate: boolean;
} {
  if (input.state !== 'confirmed') {
    return { partsAvailabilityState: null, isPartsAvailable: false, isPartsLate: false };
  }
  const hasShortage = input.moves.some((move) => move.forecastAvailability < move.productQty);
  if (hasShortage) {
    return { partsAvailabilityState: 'late', isPartsAvailable: false, isPartsLate: true };
  }
  const dates = input.moves
    .map((m) => m.forecastExpectedDate)
    .filter((d): d is string => Boolean(d));
  if (dates.length === 0) {
    return { partsAvailabilityState: 'available', isPartsAvailable: true, isPartsLate: false };
  }
  const forecastDate = dates.reduce((a, b) => (a > b ? a : b));
  if (!input.scheduleDate) {
    return { partsAvailabilityState: 'available', isPartsAvailable: true, isPartsLate: false };
  }
  const late = forecastDate > input.scheduleDate;
  const state: RepairAvailabilityState = late ? 'late' : 'expected';
  return {
    partsAvailabilityState: state,
    isPartsAvailable: false,
    isPartsLate: state === 'late',
  };
}

/** _compute_product_qty (:235-247). */
export function computeProductQtyFromPicking(input: {
  readonly hasPicking: boolean;
  readonly tracking: string | null;
  readonly lotId: bigint | null;
  readonly lotMoveLineQty: number;
  readonly productMoveQty: number;
}): number {
  if (!input.hasPicking) return 1.0;
  if ((input.tracking === 'serial' || input.tracking === 'lot') && input.lotId !== null) {
    return input.lotMoveLineQty;
  }
  return input.productMoveQty;
}
