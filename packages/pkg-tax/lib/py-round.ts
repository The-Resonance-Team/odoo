// Python `round(x)` for a float: the nearest integer, ties to even, computed on the exact double.
// Python returns an int, so the result is never -0, and it raises ValueError for NaN and OverflowError for infinity (`FloatRoundError`).
import { FloatRoundError } from '@odoo/pkg-currency/float-round';

export function pyRound(value: number): number {
  if (Number.isNaN(value)) {
    throw new FloatRoundError('value_error', 'cannot convert float NaN to integer');
  }
  if (!Number.isFinite(value)) {
    throw new FloatRoundError('overflow_error', 'cannot convert float infinity to integer');
  }
  const floor = Math.floor(value);
  const fraction = value - floor;
  let result: number;
  if (fraction !== 0.5) result = fraction < 0.5 ? floor : floor + 1;
  else result = floor % 2 === 0 ? floor : floor + 1;
  // `-0 + 0` is +0: an int has no negative zero.
  return result + 0;
}
