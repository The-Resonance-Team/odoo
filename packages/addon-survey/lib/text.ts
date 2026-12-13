// Small text and number helpers shared by the survey ports.

/**
 * Python's round(value, digits) (half to even). `Math.round` rounds half up,
 * so an exact .5 is resolved to the even neighbour here. Binary floating
 * point representation can still differ from CPython in edge cases; that is
 * recorded in docs/diff/survey-core.md.
 */
export function roundHalfEven(value: number, digits: number): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  if (Math.abs(fraction - 0.5) < Number.EPSILON * Math.max(1, Math.abs(scaled))) {
    return (floor % 2 === 0 ? floor : floor + 1) / factor;
  }
  return Math.round(scaled) / factor;
}
