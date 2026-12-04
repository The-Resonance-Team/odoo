// Python `round(x)` for a float: the nearest integer, ties to even, computed on the exact double.
// Python returns an int, so the result is never -0, and it raises for NaN and infinity.
export function pyRound(value: number): number {
  if (!Number.isFinite(value)) throw new Error(`cannot round ${value} to an integer`);
  const floor = Math.floor(value);
  const fraction = value - floor;
  let result: number;
  if (fraction !== 0.5) result = fraction < 0.5 ? floor : floor + 1;
  else result = floor % 2 === 0 ? floor : floor + 1;
  // `-0 + 0` is +0: an int has no negative zero.
  return result + 0;
}
