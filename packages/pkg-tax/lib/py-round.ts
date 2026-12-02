// Python `round(x)` for a float: the nearest integer, ties to even, computed on the exact double.
// Python returns an int, so the result is never -0, and it raises ValueError for NaN and OverflowError for infinity (`FloatRoundError`).
import { assertConvertibleToInt } from '@odoo/pkg-currency/float-round';

export function pyRound(value: number): number {
  assertConvertibleToInt(value);
  const floor = Math.floor(value);
  const fraction = value - floor;
  let result: number;
  if (fraction !== 0.5) result = fraction < 0.5 ? floor : floor + 1;
  else result = floor % 2 === 0 ? floor : floor + 1;
  // `-0 + 0` is +0: an int has no negative zero.
  return result + 0;
}
