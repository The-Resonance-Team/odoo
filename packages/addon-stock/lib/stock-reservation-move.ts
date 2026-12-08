// Pure ports of Odoo 20 stock.move reservation decisions.
// Sources: odoo-old/addons/stock/models/stock_move.py
//   _update_reserved_quantity_vals :2003-2048 (pure allocation grouping)
//   _action_assign                :2141-2278 (pure decisions)
//
// The functions take plain values: no recordset, ORM, database or access.

import {
  compareProductUnit,
  computeQuantity,
  isZeroProductUnit,
  type UnitOfMeasure,
} from '@odoo/addon-uom';

import { quantKey, type ReservedQuantityAllocation } from './stock-reservation-quant';

export interface ReservedQuantityGroup {
  /** stock.move.line location_id. */
  readonly locationId: bigint;
  /** stock.move.line lot_id. */
  readonly lotId: bigint | null;
  /** stock.move.line package_id. */
  readonly packageId: bigint | null;
  /** stock.move.line owner_id. */
  readonly ownerId: bigint | null;
  /** Summed signed quantity for this key. */
  readonly quantity: number;
}

export interface ReservedQuantitySummary {
  /** One entry per (location, lot, package, owner), in first-seen order. */
  readonly groups: readonly ReservedQuantityGroup[];
  /** taken_quantity: the signed total of all allocations. */
  readonly taken: number;
}

/**
 * The pure part of _update_reserved_quantity_vals (stock_move.py:2003-2048):
 * duplicate allocations on the same (location, lot, package, owner) are grouped
 * into one move line and their quantities summed; taken_quantity is the total.
 *
 * Gaps: choosing and updating an existing candidate move line, serial move-line
 * splitting and the UoM consistency round-trip are move-line state and are not
 * ported.
 */
export function summarizeReservedQuantity(
  allocations: readonly ReservedQuantityAllocation[],
): ReservedQuantitySummary {
  const groups = new Map<string, ReservedQuantityGroup>();
  let taken = 0;
  for (const allocation of allocations) {
    const { quant, quantity } = allocation;
    taken += quantity;
    const key = quantKey(quant);
    const group = groups.get(key);
    if (group) {
      groups.set(key, { ...group, quantity: group.quantity + quantity });
    } else {
      groups.set(key, {
        locationId: quant.locationId,
        lotId: quant.lotId,
        packageId: quant.packageId,
        ownerId: quant.ownerId,
        quantity,
      });
    }
  }
  return { groups: [...groups.values()], taken };
}

export interface AssignMoveInput {
  /** move.state. */
  readonly state: string;
  /** move.picked. Defaults to false. */
  readonly picked?: boolean;
  /** move.product_uom_qty: demand in the move UoM. */
  readonly productUomQty: number;
  /** move.quantity: already reserved quantity, in the move UoM. */
  readonly reservedAvailability: number;
  /** force_qty: when set it replaces the missing quantity and skips the state filter. */
  readonly forceQuantity?: number;
  /** move.uom_id. */
  readonly moveUom: UnitOfMeasure;
  /** move.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** Product Unit precision digits. */
  readonly digits: number;
  /** move._should_bypass_reservation(). */
  readonly bypassReservation?: boolean;
  /** Whether move.move_orig_ids is non-empty. */
  readonly hasMoveOrig?: boolean;
  /** move.procure_method. Defaults to make_to_stock. */
  readonly procureMethod?: 'make_to_stock' | 'make_to_order';
}

export type AssignDecision =
  | { readonly kind: 'skip'; readonly reason: 'state' | 'make_to_order' }
  | { readonly kind: 'assigned' }
  | {
      readonly kind: 'bypass';
      /** missing_reserved_quantity, product UoM. */
      readonly missingQuantity: number;
    }
  | {
      readonly kind: 'reserve';
      /** missing_reserved_quantity, product UoM. */
      readonly missingQuantity: number;
    }
  | { readonly kind: 'reserve-chained' };

/**
 * The pure decisions of _action_assign (stock_move.py:2141-2278) for one move:
 * whether the move is assigned already, creates move lines without touching
 * quants (bypass), reserves new quants, or needs the chained-move distribution.
 *
 * The missing demand is converted from the move UoM to the product UoM with
 * HALF-UP at the Product Unit precision, as Odoo does before reserving.
 *
 * Gaps: _get_available_move_lines (the chained distribution over done and
 * reserved move lines), putaway redirection and every state/move-line write are
 * not ported.
 */
export function computeAssignDecision(input: AssignMoveInput): AssignDecision {
  const { digits, moveUom, productUom } = input;

  if (
    input.forceQuantity === undefined &&
    ((input.picked ?? false) ||
      !['confirmed', 'waiting', 'partially_available'].includes(input.state))
  ) {
    return { kind: 'skip', reason: 'state' };
  }

  const missingUomQuantity =
    input.forceQuantity ?? input.productUomQty - input.reservedAvailability;
  if (compareProductUnit(missingUomQuantity, 0, digits) <= 0) {
    return { kind: 'assigned' };
  }
  const missingQuantity = computeQuantity(moveUom, missingUomQuantity, productUom, {
    digits,
    roundingMethod: 'HALF-UP',
  });

  if (input.bypassReservation ?? false) {
    return { kind: 'bypass', missingQuantity };
  }

  if (isZeroProductUnit(input.productUomQty, digits) && input.forceQuantity === undefined) {
    return { kind: 'assigned' };
  }

  if (!(input.hasMoveOrig ?? false)) {
    if ((input.procureMethod ?? 'make_to_stock') === 'make_to_order') {
      return { kind: 'skip', reason: 'make_to_order' };
    }
    if (isZeroProductUnit(missingQuantity, digits)) {
      return { kind: 'assigned' };
    }
    return { kind: 'reserve', missingQuantity };
  }

  return { kind: 'reserve-chained' };
}

/** stock.move state after a reservation attempt. */
export type ReservationOutcome = 'assigned' | 'partially_available' | 'unassigned';

export interface ReservedQuantityOutcomeInput {
  /** missing_reserved_quantity: what the move still needs, product UoM. */
  readonly need: number;
  /** taken_quantity: the total the reservation plan returned, product UoM. */
  readonly taken: number;
  /** Product Unit precision digits. */
  readonly digits: number;
}

/**
 * The state decision after _update_reserved_quantity in _action_assign
 * (stock_move.py:2224-2231): nothing taken leaves the move untouched, the full
 * need taken assigns it, anything else is partially available.
 */
export function classifyReservedQuantity(input: ReservedQuantityOutcomeInput): ReservationOutcome {
  if (isZeroProductUnit(input.taken, input.digits)) return 'unassigned';
  if (compareProductUnit(input.need, input.taken, input.digits) === 0) return 'assigned';
  return 'partially_available';
}
