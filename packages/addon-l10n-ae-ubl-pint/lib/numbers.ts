// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py:453
//   round(1 / invoice.invoice_currency_rate, 6)
// Python's round() rounds halfway cases to even on the exact binary value of
// the float; JavaScript's Math.round rounds them up and `value * 10 ** digits`
// adds its own binary error. The mantissa/exponent is therefore read exactly
// and the decimal rounding is done in BigInt.

/** The exact value of a finite double: mantissa * 2 ** exponent. */
function decompose(value: number): { mantissa: bigint; exponent: number } {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const sign = bits >> 63n ? -1n : 1n;
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  if (exponentBits === 0) {
    return { mantissa: sign * fraction, exponent: -1074 };
  }
  return {
    mantissa: sign * (fraction | (1n << 52n)),
    exponent: exponentBits - 1075,
  };
}

/**
 * round(value, digits) with Python's round-half-to-even tie rule
 * (account_edi_xml_pint_ae.py:453), exact for the binary value of the double.
 * `digits` is non-negative, as the Odoo call (6) is.
 */
export function roundHalfEven(value: number, digits: number): number {
  if (!Number.isFinite(value) || digits < 0) {
    return value;
  }
  const { mantissa, exponent } = decompose(value);
  const scale = 10n ** BigInt(digits);
  let numerator = mantissa * scale;
  let denominator = 1n;
  if (exponent >= 0) {
    numerator <<= BigInt(exponent);
  } else {
    denominator <<= BigInt(-exponent);
  }
  // BigInt division truncates toward zero, as Python's // on the absolute value.
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const twiceAbsRemainder = (remainder < 0n ? -remainder : remainder) * 2n;
  const awayFromZero = quotient + (numerator < 0n ? -1n : 1n);
  let rounded = quotient;
  if (twiceAbsRemainder > denominator) {
    rounded = awayFromZero;
  } else if (twiceAbsRemainder === denominator && quotient % 2n !== 0n) {
    rounded = awayFromZero;
  }
  return Number(rounded) / Number(scale);
}
