// Pure ports of Odoo 20 stock.quant reservation quantities.
// Sources: odoo-old/addons/stock/models/stock_quant.py
//   _get_available_quantity    :833-873
//   _get_reserve_quantity      :874-954 (pure core)
//   _update_reserved_quantity  :1148-1160 (delegates to _update_available_quantity)
//
// The functions take plain values: no recordset, ORM, database or access. The
// quant gather/search, removal-strategy ordering and packaging reservation stay
// with the caller (see docs/diff/stock-reservation.md).

import {
  compareProductUnit,
  computeQuantity,
  isZeroProductUnit,
  type UnitOfMeasure,
} from '@odoo/addon-uom';

/** product.tracking. */
export type QuantTracking = 'none' | 'lot' | 'serial';

export interface AvailableQuant {
  /** stock.quant.quantity, in the product UoM. */
  readonly quantity: number;
  /** stock.quant.reserved_quantity, in the product UoM. */
  readonly reservedQuantity: number;
  /** stock.quant.lot_id; absent or null for a quant without lot. */
  readonly lotId?: bigint | null;
}

export interface AvailableQuantityInput {
  /** Quants already gathered for the product, location and characteristics. */
  readonly quants: readonly AvailableQuant[];
  /** product.tracking. */
  readonly tracking: QuantTracking;
  /** Requested lot (lot_id argument), when the gather is lot-specific. */
  readonly lotId?: bigint | null;
  /** strict gather: exact lot, package, owner and location. Defaults to false. */
  readonly strict?: boolean;
  /** allow_negative: return the raw sum instead of clamping at zero. Defaults to false. */
  readonly allowNegative?: boolean;
  /** Product Unit precision digits from decimal.precision. */
  readonly digits: number;
}

/**
 * _get_available_quantity (stock_quant.py:833-873): on-hand minus reserved for
 * the gathered quants.
 *
 * - Untracked product: the plain sum, clamped to zero at the Product Unit
 *   precision unless allow_negative is set.
 * - Tracked product: the sum is split per lot (quants without lot form the
 *   'untracked' bucket); a strict lot gather skips quants without lot, and
 *   unless allow_negative only buckets strictly above zero are added.
 *
 * The gather itself (search domain, location hierarchy, removal strategy) is
 * not ported: the caller passes the quants Odoo would have gathered.
 */
export function getAvailableQuantity(input: AvailableQuantityInput): number {
  const { quants, tracking, digits } = input;
  const strict = input.strict ?? false;
  const allowNegative = input.allowNegative ?? false;
  const lotId = input.lotId ?? null;

  if (tracking === 'none') {
    // sum(quants.mapped('quantity')) - sum(quants.mapped('reserved_quantity'))
    let totalQuantity = 0;
    let totalReserved = 0;
    for (const quant of quants) {
      totalQuantity += quant.quantity;
      totalReserved += quant.reservedQuantity;
    }
    const availableQuantity = totalQuantity - totalReserved;
    if (allowNegative) return availableQuantity;
    return compareProductUnit(availableQuantity, 0, digits) >= 0 ? availableQuantity : 0;
  }

  // availaible_quantities = {lot_id: 0.0 for lot_id in set(quants.lot_ids) + ['untracked']}
  const availableByLot = new Map<bigint | 'untracked', number>();
  for (const quant of quants) {
    if (quant.lotId != null && !availableByLot.has(quant.lotId)) {
      availableByLot.set(quant.lotId, 0);
    }
  }
  availableByLot.set('untracked', 0);

  for (const quant of quants) {
    if (quant.lotId == null && strict && lotId != null) {
      continue;
    }
    const key = quant.lotId ?? 'untracked';
    availableByLot.set(
      key,
      (availableByLot.get(key) ?? 0) + quant.quantity - quant.reservedQuantity,
    );
  }

  if (allowNegative) {
    let total = 0;
    for (const quantity of availableByLot.values()) total += quantity;
    return total;
  }
  let total = 0;
  for (const quantity of availableByLot.values()) {
    if (compareProductUnit(quantity, 0, digits) > 0) total += quantity;
  }
  return total;
}

export interface ReserveQuant extends AvailableQuant {
  /** stock.quant.lot_id; null when the quant has no lot. */
  readonly lotId: bigint | null;
  /** stock.quant.location_id, part of the reservation key. */
  readonly locationId: bigint;
  /** stock.quant.package_id, part of the reservation key. */
  readonly packageId: bigint | null;
  /** stock.quant.owner_id, part of the reservation key. */
  readonly ownerId: bigint | null;
}

export interface ReservedQuantityInput {
  /** Quants already gathered and ordered by the removal strategy. */
  readonly quants: readonly ReserveQuant[];
  /** Quantity to reserve (positive) or unreserve (negative), in the product UoM. */
  readonly quantity: number;
  /** product.uom_id: the quants' UoM. */
  readonly productUom: UnitOfMeasure;
  /** move.uom_id; when set and different, the reservation is rounded to it. */
  readonly moveUom?: UnitOfMeasure | null;
  /** product.tracking. */
  readonly tracking: QuantTracking;
  /** Requested lot, forwarded to the available-quantity check. */
  readonly lotId?: bigint | null;
  /** strict gather: exact characteristics. Defaults to false. */
  readonly strict?: boolean;
  /** Product Unit precision digits. */
  readonly digits: number;
  /** product.display_name, used only by the unreserve error message. */
  readonly productDisplayName?: string;
}

export interface ReservedQuantityAllocation {
  /** The quant the quantity is taken from or given back to. */
  readonly quant: ReserveQuant;
  /** Signed quantity: positive reserves, negative unreserves. */
  readonly quantity: number;
}

/** Identity of a quant for reservation grouping: (location, lot, package, owner). */
export function quantKey(quant: ReserveQuant): string {
  return `${quant.locationId}|${quant.lotId ?? ''}|${quant.packageId ?? ''}|${quant.ownerId ?? ''}`;
}

/**
 * _get_reserve_quantity (stock_quant.py:874-954), the pure core behind
 * stock.quant._update_reserved_quantity (stock_quant.py:1148-1160): which quants
 * are picked and how much is reserved on each.
 *
 * The requested quantity is capped by the available quantity, rounded through
 * the move UoM (DOWN then HALF-UP) so a fractional move UoM never reserves more
 * than allowed, and zeroed for serial numbers that are not whole at the Product
 * Unit precision. A positive request fills quants in the given order while
 * offsetting negative quants; a negative request unreserves and raises when
 * more is asked than the quants hold.
 *
 * Gaps: the gather and its removal strategy (including least_packages), the
 * full-packaging reservation, and the quant writes are not ported.
 */
export function computeReserveQuantity(input: ReservedQuantityInput): ReservedQuantityAllocation[] {
  const { quants, productUom, digits } = input;
  const strict = input.strict ?? false;
  const moveUom = input.moveUom ?? null;
  const compare = (left: number, right: number) => compareProductUnit(left, right, digits);
  const isZero = (quantity: number) => isZeroProductUnit(quantity, digits);

  let availableQuantity = getAvailableQuantity({
    quants,
    tracking: input.tracking,
    lotId: input.lotId,
    strict,
    digits,
  });

  let quantity = Math.min(input.quantity, availableQuantity);

  // A fractional move UoM may not allow the exact reservation: round it DOWN
  // to the move UoM and back HALF-UP, so the reservation never exceeds what is
  // allowed (stock_quant.py:905-907).
  if (!strict && moveUom != null && productUom.id !== moveUom.id) {
    const quantityMoveUom = computeQuantity(productUom, quantity, moveUom, {
      digits,
      roundingMethod: 'DOWN',
    });
    quantity = computeQuantity(moveUom, quantityMoveUom, productUom, {
      digits,
      roundingMethod: 'HALF-UP',
    });
  }

  // A serial number is one indivisible unit: a fractional quantity reserves
  // nothing (stock_quant.py:909-911).
  if (input.tracking === 'serial' && compare(quantity, Math.trunc(quantity)) !== 0) {
    quantity = 0;
  }

  const allocations: ReservedQuantityAllocation[] = [];

  if (compare(quantity, 0) > 0) {
    // Reserve: only positive quants bring quantity, every reservation is removed.
    let totalQuantity = 0;
    let totalReserved = 0;
    for (const quant of quants) {
      if (compare(quant.quantity, 0) > 0) totalQuantity += quant.quantity;
      totalReserved += quant.reservedQuantity;
    }
    availableQuantity = totalQuantity - totalReserved;
  } else if (compare(quantity, 0) < 0) {
    // Unreserve: the reserved quantity is what can be given back.
    availableQuantity = 0;
    for (const quant of quants) availableQuantity += quant.reservedQuantity;
    if (compare(Math.abs(quantity), availableQuantity) > 0) {
      throw new Error(
        `It is not possible to unreserve more products of ${input.productDisplayName ?? 'the product'} than you have in stock.`,
      );
    }
  } else {
    return allocations;
  }

  // Negative quants in the same location/lot/package/owner reduce what can be
  // reserved on the positive quants next to them (stock_quant.py:926-929).
  const negativeReservedQuantity = new Map<string, number>();
  for (const quant of quants) {
    if (compare(quant.quantity - quant.reservedQuantity, 0) < 0) {
      const key = quantKey(quant);
      negativeReservedQuantity.set(
        key,
        (negativeReservedQuantity.get(key) ?? 0) + quant.quantity - quant.reservedQuantity,
      );
    }
  }

  for (const quant of quants) {
    if (compare(quantity, 0) > 0) {
      let maxQuantityOnQuant = quant.quantity - quant.reservedQuantity;
      if (compare(maxQuantityOnQuant, 0) <= 0) continue;
      const key = quantKey(quant);
      const negativeQuantity = negativeReservedQuantity.get(key) ?? 0;
      if (negativeQuantity) {
        const negativeQuantityToRemove = Math.min(Math.abs(negativeQuantity), maxQuantityOnQuant);
        negativeReservedQuantity.set(key, negativeQuantity + negativeQuantityToRemove);
        maxQuantityOnQuant -= negativeQuantityToRemove;
      }
      if (compare(maxQuantityOnQuant, 0) <= 0) continue;
      maxQuantityOnQuant = Math.min(maxQuantityOnQuant, quantity);
      allocations.push({ quant, quantity: maxQuantityOnQuant });
      quantity -= maxQuantityOnQuant;
      availableQuantity -= maxQuantityOnQuant;
    } else {
      const maxQuantityOnQuant = Math.min(quant.reservedQuantity, Math.abs(quantity));
      allocations.push({ quant, quantity: -maxQuantityOnQuant });
      quantity += maxQuantityOnQuant;
      availableQuantity += maxQuantityOnQuant;
    }

    if (isZero(quantity) || isZero(availableQuantity)) break;
  }

  return allocations;
}
