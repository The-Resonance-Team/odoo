// Python's round(value, 2), as used by the mrp.workorder duration totals.
// Python rounds the exact binary value of the double, ties to even; Math.round
// and toFixed do not (2.675 is 2.67499... and rounds to 2.67). The digits are
// computed on the exact double with BigInt, the same technique as pkg-tax
// floatRepr, which addon-mrp cannot import through its entry point.

const view = new DataView(new ArrayBuffer(8));

function decompose(value: number): { negative: boolean; mantissa: bigint; exponent: number } {
  view.setFloat64(0, value);
  const high = view.getUint32(0);
  const low = view.getUint32(4);
  const biased = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  return biased === 0
    ? { negative: high >>> 31 === 1, mantissa: fraction, exponent: -1074 }
    : { negative: high >>> 31 === 1, mantissa: fraction | (1n << 52n), exponent: biased - 1075 };
}

/** round(value, 2): the nearest two-decimal number, exact ties to even. */
export function roundTwo(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`cannot round ${value} to 2 digits`);
  }
  const { negative, mantissa, exponent } = decompose(value);
  const scaled = mantissa * 100n;
  let units: bigint;
  if (exponent >= 0) {
    units = scaled << BigInt(exponent);
  } else {
    const divisor = 1n << BigInt(-exponent);
    units = scaled / divisor;
    const twiceRemainder = (scaled % divisor) * 2n;
    if (twiceRemainder > divisor || (twiceRemainder === divisor && units % 2n === 1n)) {
      units += 1n;
    }
  }
  const text = `${units}`.padStart(3, '0');
  const rounded = Number(`${text.slice(0, -2)}.${text.slice(-2)}`);
  return negative ? -rounded : rounded;
}
