// Small Python-semantics helpers shared by the port. They are private to the
// package (packages/README.md); the public entry point re-exports only what the
// addon port needs.

/**
 * Python `str()` for the scalar values that cross the Nuvei boundary.
 *
 * Numbers are the one place JavaScript cannot recover Python's type: an
 * integer-valued float (1000.0) and an int (1000) are the same JS value. They
 * are rendered as ints here. Callers that own a known float format it with
 * `pythonFloatStr` first, which `buildRenderingValues` does.
 */
export function pythonStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'string') return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'number') return String(value);
  return String(value);
}

/** Python `str()` of a float: 1000.0 stays "1000.0", unlike JS "1000". */
export function pythonFloatStr(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e16) return `${value}.0`;
  return String(value);
}

/** Python `value[:limit]`, which slices code points, not UTF-16 units. */
export function truncateCodePoints(value: string, limit: number): string {
  const points = Array.from(value);
  return points.length <= limit ? value : points.slice(0, limit).join('');
}

/**
 * Python `urllib.parse.quote_plus` with the default safe set, as werkzeug's
 * `url_encode` uses it. `encodeURIComponent` leaves !'()* unescaped; Python
 * escapes them.
 */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Python `urllib.parse.urlencode` for a flat mapping, in insertion order. */
export function urlEncode(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`)
    .join('&');
}

/**
 * `odoo.tools.consteq`: compare without an early exit on the first difference.
 * Length is not secret here (both sides are fixed-size digests or tokens).
 */
export function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a[index] ^ b[index];
  }
  return difference === 0;
}

/**
 * `payment.utils.split_partner_name` (odoo-old/addons/payment/utils.py:231-242),
 * a pure helper payment_nuvei calls. Python indexes `parts[0]` and would raise
 * IndexError on an empty name; this returns two empty strings instead.
 */
export function splitPartnerName(partnerName: string): [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part.length > 0);
  if (parts.length === 0) return ['', ''];
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}
