// Python value semantics of the FBR payload.
// Odoo 20 runs on CPython 3.12+ (odoo-old/odoo/release.py, MIN_PY_VERSION).

/**
 * CPython 3.12+ `sum()` of floats from its int start 0 (compensated, Neumaier):
 * Python/bltinmodule.c, builtin_sum_impl. The FBR totals are `sum(...)` over
 * generator expressions, so they get this exact accumulation, not a plain loop.
 */
export function pythonSum(values: Iterable<number>): number {
  const iterator = values[Symbol.iterator]();
  const first = iterator.next();
  // An empty sum is the int 0.
  if (first.done) return 0;
  // `0 + x`: the int start is added once, which turns -0 into +0.
  let total = 0 + first.value;
  let compensation = 0.0;
  for (let next = iterator.next(); !next.done; next = iterator.next()) {
    const value = next.value;
    const sum = total + value;
    if (Math.abs(total) >= Math.abs(value)) compensation += total - sum + value;
    else compensation += value - sum + total;
    total = sum;
  }
  // CPython skips a zero or non-finite compensation (keeps the sign, and inf is not NaN).
  if (compensation !== 0 && Number.isFinite(compensation)) total += compensation;
  return total;
}

/**
 * `repr(float)` as json.dumps writes it (Python/floatobject.c, float_repr):
 * a float always shows a fraction or an exponent, and an exponent keeps its
 * sign and at least two digits.
 */
export function pyFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (value === Infinity) return 'Infinity';
  if (value === -Infinity) return '-Infinity';
  if (Object.is(value, -0)) return '-0.0';
  if (Number.isInteger(value) && Math.abs(value) < 1e16) return `${value}.0`;
  return String(value).replace(
    /e([+-])(\d+)$/,
    (_match, sign: string, digits: string) => `e${sign}${digits.padStart(2, '0')}`,
  );
}

/** `str()` of the scalar values the URL builders interpolate. */
export function pyStr(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

/**
 * `urllib.parse.urlencode` for an ordered mapping of scalars
 * (urllib/parse.py, quote_plus with the default `safe=''`).
 */
export function pyUrlencode(
  params: Iterable<readonly [string, string | number | boolean | null | undefined]>,
): string {
  const parts: string[] = [];
  for (const [key, value] of params) parts.push(`${quotePlus(key)}=${quotePlus(pyStr(value))}`);
  return parts.join('&');
}

// quote_plus: quote(value, safe='') with spaces as '+'. encodeURIComponent
// leaves !'()* unescaped where Python escapes them, and ~ unescaped in both.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replaceAll('%20', '+');
}

/** `value[:length]`: Python slices by code point, JS by UTF-16 unit. */
export function pySlice(value: string, length: number): string {
  return Array.from(value).slice(0, length).join('');
}
