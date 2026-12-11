// Python number semantics used by the ported computes.
// Odoo's round() rounds half to even, unlike Math.round; the score names use
// f"{score:.0f}", which shares that rounding.

/**
 * Python's round(value) for a finite number: round half to even. The ported
 * scores are non-negative, so the negative-sign edge of format() is not
 * reproduced.
 */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** Python's f"{value:.0f}" for the non-negative matching scores. */
export function formatScorePercent(value: number): string {
  return String(pythonRound(value));
}
