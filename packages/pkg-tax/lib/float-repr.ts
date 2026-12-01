// Port of `float_repr` (odoo-old/odoo/tools/float_utils.py:313-334): `float_is_zero` gives 0.0, then
// Python's `"%.*f" % (digits, value)`, which formats the exact binary value and breaks ties to even.
// `toFixed` is not that (0.125 at 2 digits is "0.13" there, "0.12" in Python, and it keeps no -0),
// so the digits are computed on the double's exact value with BigInt.

import { floatIsZero } from '@odoo/pkg-currency/float-round';

const view = new DataView(new ArrayBuffer(8));

// |value| = mantissa * 2 ** exponent exactly, for a finite value.
function decompose(value: number): { mantissa: bigint; exponent: number } {
  view.setFloat64(0, value);
  const high = view.getUint32(0);
  const biased = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(view.getUint32(4));
  return biased === 0
    ? { mantissa: fraction, exponent: -1074 }
    : { mantissa: fraction | (1n << 52n), exponent: biased - 1075 };
}

export function floatRepr(value: number, precisionDigits: number): string {
  if (floatIsZero(value, { precisionDigits })) value = 0.0;
  if (Number.isNaN(value)) return 'nan';
  if (!Number.isFinite(value)) return value < 0 ? '-inf' : 'inf';
  const { mantissa, exponent } = decompose(value);
  const scaled = mantissa * 10n ** BigInt(precisionDigits);
  let units: bigint;
  if (exponent >= 0) {
    units = scaled << BigInt(exponent);
  } else {
    const divisor = 1n << BigInt(-exponent);
    units = scaled / divisor;
    const twiceRemainder = (scaled % divisor) * 2n;
    if (twiceRemainder > divisor || (twiceRemainder === divisor && units % 2n === 1n)) units += 1n;
  }
  const digits = units.toString().padStart(precisionDigits + 1, '0');
  const split = digits.length - precisionDigits;
  const text = precisionDigits === 0 ? digits : `${digits.slice(0, split)}.${digits.slice(split)}`;
  // The sign survives rounding to zero ("%.0f" % -0.5 is "-0"); a zero value was made +0.0 above.
  return value < 0 ? `-${text}` : text;
}
