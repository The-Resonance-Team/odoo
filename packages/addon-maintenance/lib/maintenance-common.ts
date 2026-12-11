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
  const factor = 10 ** digits;
  const scaled = Number((value * factor).toPrecision(15));
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  if (fraction > 0.5) return (floor + 1) / factor;
  if (fraction < 0.5) return floor / factor;
  return (floor % 2 === 0 ? floor : floor + 1) / factor;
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
