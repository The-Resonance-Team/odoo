// Shared pure helpers for the maintenance ports.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee) and CPython value semantics.

/** A leaf of an Odoo domain, e.g. `['company_id', 'in', [1]]`. */
export type DomainLeaf = readonly [string, string, unknown];

/** An Odoo domain in prefix notation: operators and leaves, in source order. */
export type OdooDomain = ReadonlyArray<string | DomainLeaf>;

/**
 * Python truthiness for the plain values an Odoo field can hold. An Odoo
 * recordset is modelled by its id or null, never by an object.
 */
export function isOdooTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (value === true) return true;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'bigint') return value !== 0n;
  if (typeof value === 'string') return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (value instanceof Map || value instanceof Set) return value.size > 0;
  return true;
}

/**
 * Python `round(value, digits)` for a float: round-half-even on the binary
 * double, used by `_compute_duration` (maintenance.py:353-359). The scaling
 * is trimmed to 15 significant digits so ordinary durations do not turn a
 * decimal tie into a one-ulp miss; exact binary ties still round to even.
 */
export function pythonRound(value: number, digits: number): number {
  if (Number.isNaN(value)) throw new Error('cannot convert float NaN to integer');
  if (!Number.isFinite(value)) throw new Error('cannot convert float infinity to integer');
  if (value === 0) return value;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value, false);
  const high = view.getUint32(0, false);
  const low = view.getUint32(4, false);
  const negative = (high & 0x80000000) !== 0;
  const exponentBits = (high >>> 20) & 0x7ff;
  const fractionBits = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  const mantissa = negative
    ? -(exponentBits === 0 ? fractionBits : (1n << 52n) | fractionBits)
    : exponentBits === 0
      ? fractionBits
      : (1n << 52n) | fractionBits;
  const exponent = exponentBits === 0 ? -1074 : exponentBits - 1075;
  let numerator = mantissa * 10n ** BigInt(digits);
  let denominator = 1n;
  if (exponent > 0) numerator <<= BigInt(exponent);
  else if (exponent < 0) denominator <<= BigInt(-exponent);
  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const twice = 2n * (remainder < 0n ? -remainder : remainder);
  if (twice > denominator || (twice === denominator && quotient % 2n !== 0n)) {
    quotient += numerator < 0n ? -1n : 1n;
  }
  if (quotient === 0n) return value < 0 ? -0 : 0;
  return Number(digits === 0 ? `${quotient}` : `${quotient}e-${digits}`);
}

/** `int(value or 0)`, the cache conversion of an Odoo Integer field. */
export function toOdooInteger(value: number): number {
  return Math.trunc(value || 0);
}

/** Recordset union `a | b`: first-occurrence order, duplicate ids removed. */
export function unionIds(left: readonly bigint[], right: readonly bigint[]): bigint[] {
  const seen = new Set<bigint>(left);
  const result = [...left];
  for (const id of right) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}
