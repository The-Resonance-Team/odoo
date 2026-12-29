// Amount formatting and rounding for the Authorize.Net requests.
// Sources: odoo-old/addons/payment_authorize/models/
//   authorize_request.py _prepare_authorization_transaction_request (str(tx.amount))
//   authorize_request.py capture / refund (str(amount))
//   payment_transaction.py _send_refund_request / _send_capture_request
//     (round(self.amount, self.currency_id.decimal_places))

/**
 * Python's `str` of a float: the shortest round-trip digits, always with a
 * decimal point, and an exponent with a sign and at least two digits.
 *
 * The exponent threshold differs from Python above 1e16 (JavaScript only
 * switches to exponent notation at 1e21); payment amounts never reach it.
 */
export function formatAmount(amount: number): string {
  if (Object.is(amount, -0)) {
    return '-0.0';
  }
  const text = String(amount);
  if (!/[eE]/.test(text)) {
    return Number.isInteger(amount) ? `${text}.0` : text;
  }
  const [mantissa, exponentText] = text.split(/[eE]/);
  const exponent = Number(exponentText);
  const sign = exponent < 0 ? '-' : '+';
  return `${mantissa}e${sign}${String(Math.abs(exponent)).padStart(2, '0')}`;
}

/**
 * Python's `round(value, decimalPlaces)`: round the exact binary value of the
 * double to the nearest multiple of 10^-decimalPlaces, ties to even. The exact
 * BigInt arithmetic is what makes 2.675 round to 2.67 like Python, instead of
 * the 2.68 a decimal-string implementation returns.
 *
 * Odoo passes a currency's decimal_places (>= 0). Non-finite values and values
 * whose scaled magnitude exceeds the safe-integer range are returned as-is.
 */
export function roundAmount(amount: number, decimalPlaces: number): number {
  if (!Number.isFinite(amount) || decimalPlaces < 0 || Math.abs(amount) >= 1e21) {
    return amount;
  }
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, amount);
  const bits = view.getBigUint64(0);
  const negative = bits >> 63n === 1n;
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & ((1n << 52n) - 1n);
  const mantissa = exponentBits === 0 ? fraction : fraction | (1n << 52n);
  const exponent = exponentBits === 0 ? -1074 : exponentBits - 1075;
  if (mantissa === 0n) {
    return amount;
  }
  // value = mantissa * 2^exponent, so value * 10^d = mantissa * 5^d * 2^(exponent + d).
  const scale = 10n ** BigInt(decimalPlaces);
  const numerator = mantissa * 5n ** BigInt(decimalPlaces);
  const binaryShift = exponent + decimalPlaces;
  let rounded: bigint;
  if (binaryShift >= 0) {
    rounded = numerator << BigInt(binaryShift);
  } else {
    const shift = BigInt(-binaryShift);
    rounded = numerator >> shift;
    const remainder = numerator & ((1n << shift) - 1n);
    const twice = remainder << 1n;
    const half = 1n << shift;
    if (twice > half || (twice === half && (rounded & 1n) === 1n)) {
      rounded += 1n;
    }
  }
  const value = Number(rounded) / Number(scale);
  return negative ? -value : value;
}
