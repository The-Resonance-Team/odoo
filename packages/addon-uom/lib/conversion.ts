// Pure port of Odoo 20 `addons/uom/models/uom_uom.py` conversion methods.
// Source: odoo-old/addons/uom/models/uom_uom.py:67-73,114-132,142-199.
// Identity is the canonical bigint id; factor is an already-resolved float.
// ORM concerns (recordsets, cache, access, defaults, hierarchy) are absent.

import {
  floatCompare,
  floatIsZero,
  floatRound,
  type RoundingMethod,
} from '@odoo/pkg-currency/float-round';

export interface UnitOfMeasure {
  // Canonical 64-bit identity, matching packages/pkg-db UnitOfMeasure.id.
  readonly id: bigint;
  // A resolved Odoo-equivalent Python float, never a raw Prisma Decimal.
  readonly factor: number;
  readonly relativeFactor?: number;
}

type MaybeUnit = UnitOfMeasure | null | undefined;

export interface ConvertOptions {
  readonly round?: boolean;
  readonly roundingMethod?: RoundingMethod;
  // Already-resolved 'Product Unit' digits. Required whenever rounding runs.
  readonly digits?: number;
}

// decimal.precision.precision_get falls back to 2 only when the row is absent.
// 2 is never assumed: callers resolve and pass the stored integer.
function requireDigits(digits: number | undefined): number {
  if (typeof digits !== 'number' || !Number.isInteger(digits) || digits < 0) {
    throw new Error(
      'Product Unit precision is required: resolve decimal.precision row before rounding',
    );
  }
  return digits;
}

// Number(null) silently becomes zero; reject a missing/non-finite factor.
function requireFactor(value: number, role: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${role} factor is missing or not finite; resolve nullable Decimal before use`);
  }
  return value;
}

// Python raises ZeroDivisionError on a zero denominator; JS would yield Infinity.
function requireNonZeroFactor(value: number, role: string): number {
  requireFactor(value, role);
  if (value === 0) {
    throw new Error(`float division by zero: ${role} factor is zero`);
  }
  return value;
}

function sameUnit(left: MaybeUnit, right: MaybeUnit): boolean {
  return left != null && right != null && left.id === right.id;
}

// Python `not qty` is true for 0.0 but false for NaN.
function isFalsyNumber(value: number): boolean {
  return value === 0;
}

// _compute_quantity: qty * from.factor / to.factor, rounded UP by default.
export function computeQuantity(
  from: MaybeUnit,
  qty: number,
  to: MaybeUnit,
  options: ConvertOptions = {},
): number {
  if (from == null || isFalsyNumber(qty)) return qty;

  let amount: number;
  if (sameUnit(from, to)) {
    amount = qty;
  } else {
    amount = qty * requireFactor(from.factor, 'from');
    if (to != null) amount = amount / requireNonZeroFactor(to.factor, 'to');
  }

  if (to != null && (options.round ?? true)) {
    return floatRound(amount, {
      precisionDigits: requireDigits(options.digits),
      roundingMethod: options.roundingMethod ?? 'UP',
    });
  }
  return amount;
}

// _compute_price: factors run the opposite way and the result is not rounded.
export function computePrice(price: number, from: MaybeUnit, to: MaybeUnit): number {
  // The source calls self.ensure_one() before testing `not self`.
  if (from == null) {
    throw new Error('Expected singleton: <empty unit of measure>');
  }
  if (isFalsyNumber(price) || to == null || sameUnit(from, to)) return price;
  const amount = price * requireFactor(to.factor, 'to');
  return amount / requireNonZeroFactor(from.factor, 'from');
}

// round / compare / is_zero: precision is always explicit.
export function roundProductUnit(
  value: number,
  digits: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  return floatRound(value, {
    precisionDigits: requireDigits(digits),
    roundingMethod,
  });
}

export function compareProductUnit(left: number, right: number, digits: number): -1 | 0 | 1 {
  return floatCompare(left, right, { precisionDigits: requireDigits(digits) });
}

export function isZeroProductUnit(value: number, digits: number): boolean {
  return floatIsZero(value, { precisionDigits: requireDigits(digits) });
}

// _check_qty: self is the packaging unit and the argument is the product unit.
export function checkQty(
  productQty: number,
  packagingUnit: UnitOfMeasure,
  productUnit: UnitOfMeasure,
  digits?: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  const packagingQty = computeQuantity(packagingUnit, 1, productUnit, {
    digits: requireDigits(digits),
  });
  if (sameUnit(packagingUnit, productUnit)) return productQty;
  if (productQty !== 0 && packagingQty !== 0) {
    return (
      floatRound(productQty / packagingQty, {
        precisionRounding: 1,
        roundingMethod,
      }) * packagingQty
    );
  }
  return productQty;
}

// _compute_factor: factor = relative_factor * parent.factor.
export function deriveFactor(relativeFactor: number, parentFactor?: number): number {
  const base = requireNonZeroFactor(relativeFactor, 'relative');
  return parentFactor === undefined ? base : base * requireFactor(parentFactor, 'parent');
}

// _check_factor: only a reference unit (no relative unit) may be 1.0;
// anything else without a reference is rejected with Odoo's UserError text.
export function checkFactor(relativeFactor: number, hasRelativeUnit: boolean): void {
  if (!hasRelativeUnit && relativeFactor !== 1.0) {
    throw new Error('Reference unit of measure is missing.');
  }
}

// _has_common_reference: whether two parent_path values share a leading
// segment. Odoo 20 removed categories; this hierarchy check replaced them.
export function hasCommonReference(leftPath: string, rightPath: string): boolean {
  const left = leftPath.split('/');
  const right = rightPath.split('/');
  const common: string[] = [];
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    if (left[index] !== right[index]) break;
    common.push(left[index]);
  }
  return common.length > 0;
}
