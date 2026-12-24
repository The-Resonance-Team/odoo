// Python float string semantics used when Odoo copies amounts into PayPal
// payloads: `str(amount)` and `float_repr(value, decimal_places)`.
import { isCurrencyZero } from '@odoo/pkg-currency';

/**
 * Python `str(float)`: an integral float keeps its `.0`, and negative zero
 * stays `-0.0`. Exponent formatting differs from Python outside the range
 * PayPal amounts use (1e-4 to 1e16); see the ledger.
 */
export function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';
  if (Number.isInteger(value)) return `${value}.0`;
  return String(value);
}

/**
 * `odoo.tools.float_repr` (float_utils.py:313-329): zero at the given number
 * of digits becomes 0.0, then `"%.*f"` renders exactly that many decimals.
 */
export function floatRepr(value: number, decimals: number): string {
  const normalized = isCurrencyZero(value, 10 ** -decimals) ? 0 : value;
  return normalized.toFixed(decimals);
}
