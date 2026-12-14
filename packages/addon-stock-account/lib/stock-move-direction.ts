// Pure ports of Odoo 20 stock.move valuation direction and checks.
// Sources: odoo-old/addons/stock_account/models/stock_move.py
//   _compute_is_in                   :87-93
//   _compute_is_out                  :95-101
//   _compute_is_dropship             :103-109
//   _compute_is_valued               :111-114
//   _is_in                           :769-777
//   _is_out                          :799-807
//   _is_dropshipped                  :809-818
//   _is_dropshipped_returned         :820-829
//   _should_create_account_move      :882-890
//   _should_exclude_for_valuation    :892-898
//   _is_returned                     :900-906
//
// Move lines are plain facts: the caller resolves picked, location
// valuation and owner exclusion per line. No recordset is involved.

import type { MoveState } from '@odoo/addon-stock';
import { isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import type { ValuationMode } from './types';

export type LocationUsage =
  | 'supplier'
  | 'customer'
  | 'internal'
  | 'transit'
  | 'inventory'
  | 'production'
  | 'view';

export interface LocationRef {
  readonly usage: LocationUsage;
  /** location.company_id; null when the location belongs to no company. */
  readonly companyId: bigint | null;
}

function isExternalSupplier(location: LocationRef): boolean {
  return (
    location.usage === 'supplier' || (location.usage === 'transit' && location.companyId === null)
  );
}

function isExternalCustomer(location: LocationRef): boolean {
  return (
    location.usage === 'customer' || (location.usage === 'transit' && location.companyId === null)
  );
}

export interface DropshipLocationsInput {
  readonly source: LocationRef;
  readonly destination: LocationRef;
}

/**
 * _is_dropshipped (stock_move.py:809-818): a supplier (or company-less
 * transit) origin shipping straight to a customer (or company-less transit).
 */
export function isDropshipped(input: DropshipLocationsInput): boolean {
  return isExternalSupplier(input.source) && isExternalCustomer(input.destination);
}

/**
 * _is_dropshipped_returned (stock_move.py:820-829): the mirrored move, from a
 * customer back to a supplier.
 */
export function isDropshippedReturned(input: DropshipLocationsInput): boolean {
  return isExternalCustomer(input.source) && isExternalSupplier(input.destination);
}

export interface MoveLineValuationFacts {
  /** stock.move.line.picked. */
  readonly picked: boolean;
  /** _should_exclude_for_valuation(): a third-party owner. */
  readonly excludedForValuation: boolean;
  /** location_id._should_be_valued(). */
  readonly sourceValued: boolean;
  /** location_dest_id._should_be_valued(). */
  readonly destinationValued: boolean;
}

/**
 * _get_in_move_lines (stock_move.py:749-767): a picked, non-consigned line
 * entering the company (unvalued source, valued destination).
 */
export function hasInMoveLines(lines: readonly MoveLineValuationFacts[]): boolean {
  return lines.some(
    (line) =>
      line.picked && !line.excludedForValuation && !line.sourceValued && line.destinationValued,
  );
}

/**
 * _get_out_move_lines (stock_move.py:779-797): a picked, non-consigned line
 * leaving the company (valued source, unvalued destination).
 */
export function hasOutMoveLines(lines: readonly MoveLineValuationFacts[]): boolean {
  return lines.some(
    (line) =>
      line.picked && !line.excludedForValuation && line.sourceValued && !line.destinationValued,
  );
}

export interface MoveDirectionInput {
  readonly state: MoveState;
  readonly lines: readonly MoveLineValuationFacts[];
}

/**
 * _compute_is_in (stock_move.py:87-93) with _is_in (:769-777): only a done
 * move can be incoming, and a returned dropship is not.
 */
export function computeIsIn(
  input: MoveDirectionInput & { readonly returnedDropship: boolean },
): boolean {
  return input.state === 'done' && hasInMoveLines(input.lines) && !input.returnedDropship;
}

/**
 * _compute_is_out (stock_move.py:95-101) with _is_out (:799-807): only a done
 * move can be outgoing, and a dropship is not.
 */
export function computeIsOut(
  input: MoveDirectionInput & { readonly dropshipped: boolean },
): boolean {
  return input.state === 'done' && hasOutMoveLines(input.lines) && !input.dropshipped;
}

/**
 * _compute_is_dropship (stock_move.py:103-109): a done move is a dropship
 * when it is a dropship or a returned dropship.
 */
export function computeIsDropship(input: {
  readonly state: MoveState;
  readonly dropshipped: boolean;
  readonly returnedDropship: boolean;
}): boolean {
  return input.state === 'done' && (input.dropshipped || input.returnedDropship);
}

/** _compute_is_valued (stock_move.py:111-114): a move is valued when in or out. */
export function computeIsValued(input: {
  readonly isIn: boolean;
  readonly isOut: boolean;
}): boolean {
  return input.isIn || input.isOut;
}

export interface AccountMoveCreationInput {
  readonly isStorable: boolean;
  readonly isValued: boolean;
  /** location_id.valuation_account_id. */
  readonly sourceValuationAccountId: bigint | null;
  /** location_dest_id.valuation_account_id. */
  readonly destinationValuationAccountId: bigint | null;
  /** stock.move.quantity. */
  readonly quantity: number;
  /** stock.move.uom_id. */
  readonly uom: UnitOfMeasure;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
  /** product_id.valuation. */
  readonly valuation: ValuationMode;
}

/**
 * _should_create_account_move (stock_move.py:882-890): a storable, valued,
 * non-zero real-time move touching a valuation account.
 */
export function shouldCreateAccountMove(input: AccountMoveCreationInput): boolean {
  return (
    input.isStorable &&
    input.isValued &&
    (input.destinationValuationAccountId !== null || input.sourceValuationAccountId !== null) &&
    !isZeroProductUnit(input.quantity, input.digits) &&
    input.valuation === 'real_time'
  );
}

export interface RestrictPartnerInput {
  /** stock.move.restrict_partner_id. */
  readonly restrictPartnerId: bigint | null;
  /** company_id.partner_id. */
  readonly companyPartnerId: bigint;
}

/**
 * _should_exclude_for_valuation (stock_move.py:892-898): a move restricted to
 * a partner other than the company partner is consigned and not valued.
 */
export function shouldExcludeRestrictedPartnerFromValuation(input: RestrictPartnerInput): boolean {
  return input.restrictPartnerId !== null && input.restrictPartnerId !== input.companyPartnerId;
}

export type ValuedType = 'in' | 'out' | 'other';

export interface ReturnedMoveInput {
  readonly valuedType: ValuedType;
  readonly sourceUsage: LocationUsage;
  readonly destinationUsage: LocationUsage;
  /** picking_id.return_picking_id is set. */
  readonly hasReturnPicking: boolean;
}

/**
 * _is_returned (stock_move.py:900-906): an incoming move from a customer or
 * an outgoing move to a supplier is a return; other moves follow the picking.
 */
export function isReturned(input: ReturnedMoveInput): boolean {
  if (input.valuedType === 'in') return input.sourceUsage === 'customer';
  if (input.valuedType === 'out') return input.destinationUsage === 'supplier';
  return input.hasReturnPicking;
}
