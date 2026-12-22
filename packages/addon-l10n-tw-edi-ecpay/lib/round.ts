/**
 * Odoo's float rounding, used by the ECPay amount arithmetic.
 *
 * `floatRound` is Odoo's `float_round` (odoo/tools/float_utils.py:72-154) for
 * the HALF-UP method, the only one this addon uses: `float_round(...,
 * precision_rounding=0.01)` in account_move.py and `currency_id.round(...)`.
 * The normalize/round/denormalize sequence and the scaled epsilon that tips
 * floating-point ties away from zero are kept exactly.
 */

export type RoundingMethod = 'HALF-UP';

/**
 * odoo/tools/float_utils.py:72-154, HALF-UP branch (:133-134).
 *
 * Only HALF-UP is ported: the other methods (HALF-EVEN, HALF-DOWN, UP, DOWN)
 * are never used by l10n_tw_edi_ecpay. `precisionRounding` must be positive.
 */
export function floatRound(
  value: number,
  precisionRounding: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  if (precisionRounding === 0 || value === 0) {
    return 0;
  }

  // The two closures read `roundingFactor` at call time, like the Python
  // closures: the swap after the inversion must therefore happen before the
  // calls below, not by rebinding the factor inside each closure.
  let roundingFactor = precisionRounding;
  const divide = (val: number): number => val / roundingFactor;
  const multiply = (val: number): number => val * roundingFactor;
  let normalize = divide;
  let denormalize = multiply;
  if (roundingFactor < 1) {
    // Inverting small rounding factors reduces rounding errors (Odoo :114-117).
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [multiply, divide];
  }

  const normalizedValue = normalize(value);
  const epsilonMagnitude = Math.log2(Math.abs(normalizedValue));
  const epsilon = 2 ** (epsilonMagnitude - 50);
  // `round()` in Odoo is Python's round, but the epsilon tips every tie away
  // from zero before it runs, which is what Math.round does for positive
  // values and what the sign-aware epsilon makes it do for negative ones.
  const result = Math.round(normalizedValue + Math.sign(normalizedValue) * epsilon);
  if (roundingMethod !== 'HALF-UP') {
    throw new Error(`unknown rounding method: ${roundingMethod}`);
  }
  return denormalize(result);
}
