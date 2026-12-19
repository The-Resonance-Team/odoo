// Python's `%.2f` float formatting, used by delivery.price.rule._compute_name
// (odoo-old/addons/delivery/models/delivery_price_rule.py:29-54).
//
// Python formats the exact binary value of the double and rounds half to even;
// JavaScript's toFixed rounds ties away from zero. 1.125 is an exact tie:
// Python gives "1.12", toFixed gives "1.13". Splitting the double into its
// mantissa and exponent recovers the exact value, so the decimal rounding is
// exact too.

interface DoubleParts {
  readonly mantissa: bigint;
  readonly exponent: number;
}

function splitDouble(magnitude: number): DoubleParts {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, magnitude);
  const high = view.getUint32(0);
  const low = view.getUint32(4);
  const exponentBits = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  if (exponentBits === 0) return { mantissa: fraction, exponent: -1074 };
  return { mantissa: fraction | (1n << 52n), exponent: exponentBits - 1075 };
}

/** `"%.2f" % value`, including Python's `-0.00`, `nan`, `inf` and `-inf`. */
export function formatPythonFloat2(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  const negative = value < 0 || Object.is(value, -0);
  const { mantissa, exponent } = splitDouble(Math.abs(value));
  let scaled: bigint;
  if (exponent >= 0) {
    scaled = mantissa * (1n << BigInt(exponent)) * 100n;
  } else {
    const denominator = 1n << BigInt(-exponent);
    const numerator = mantissa * 100n;
    const quotient = numerator / denominator;
    const remainder = numerator % denominator;
    const doubled = remainder * 2n;
    scaled =
      doubled > denominator || (doubled === denominator && quotient % 2n === 1n)
        ? quotient + 1n
        : quotient;
  }
  const digits = scaled.toString().padStart(3, '0');
  return `${negative ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}
