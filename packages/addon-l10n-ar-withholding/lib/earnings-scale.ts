/**
 * The earnings scale (`l10n_ar.earnings.scale` and its lines).
 *
 * Source: odoo-old/addons/l10n_ar_withholding/models/l10n_ar_earnings_scale.py
 * and l10n_ar_earnings_scale_line.py (pinned 67611077d3ee).
 */

/** A `l10n_ar.earnings.scale.line` bracket; `_order = 'to_amount'` (l10n_ar_earnings_scale_line.py:7). */
export interface EarningsScaleLine {
  /** `to_amount`: the top of the bracket. */
  readonly toAmount: number;
  /** `percentage`: applied to what exceeds the bracket's `from_amount`. */
  readonly percentage: number;
}

/** A bracket with the values Odoo computes for `from_amount` and `fixed_amount`. */
export interface ComputedEarningsScaleLine extends EarningsScaleLine {
  /** `from_amount`: where the previous bracket ends. */
  readonly fromAmount: number;
  /** `fixed_amount`: what the lower brackets withhold in full. */
  readonly fixedAmount: number;
}

/** The brackets below a `to_amount`: Odoo filters `to_amount < line.to_amount` (strictly). */
function lowerBrackets(
  lines: readonly EarningsScaleLine[],
  toAmount: number,
): readonly EarningsScaleLine[] {
  return lines.filter((line) => line.toAmount < toAmount);
}

/**
 * `_compute_from_amount` (l10n_ar_earnings_scale_line.py:39-43): a bracket
 * starts where the previous one ends, the lowest one at zero.
 */
export function earningsScaleLineFromAmount(
  lines: readonly EarningsScaleLine[],
  toAmount: number,
): number {
  const lower = lowerBrackets(lines, toAmount);
  return lower.length === 0 ? 0 : Math.max(...lower.map((line) => line.toAmount));
}

/**
 * `_compute_fixed_amount` (l10n_ar_earnings_scale_line.py:46-53): ARCA
 * publishes this column, but it only accumulates what the lower brackets
 * withhold: `sum((to - from) * percentage / 100)` over them.
 */
export function earningsScaleLineFixedAmount(
  lines: readonly EarningsScaleLine[],
  toAmount: number,
): number {
  return lowerBrackets(lines, toAmount).reduce((total, bracket) => {
    const from = earningsScaleLineFromAmount(lines, bracket.toAmount);
    return total + ((bracket.toAmount - from) * bracket.percentage) / 100;
  }, 0);
}

/** One bracket with both computed columns of l10n_ar_earnings_scale_line.py:39-53. */
export function computeEarningsScaleLine(
  line: EarningsScaleLine,
  lines: readonly EarningsScaleLine[],
): ComputedEarningsScaleLine {
  return {
    ...line,
    fromAmount: earningsScaleLineFromAmount(lines, line.toAmount),
    fixedAmount: earningsScaleLineFixedAmount(lines, line.toAmount),
  };
}

/** Every bracket of a scale, in the order given (Odoo's `_order` is `to_amount`). */
export function computeEarningsScale(
  lines: readonly EarningsScaleLine[],
): readonly ComputedEarningsScaleLine[] {
  return lines.map((line) => computeEarningsScaleLine(line, lines));
}

/**
 * `_l10n_ar_get_tax_amount_from_bracket` (l10n_ar_earnings_scale.py:11-26):
 * the progressive scale replaces the rate of the taxes using it. The bracket
 * is the first (`to_amount` order) whose `from_amount <= net < to_amount`;
 * above the last one the last bracket still applies, because ARCA tables end
 * with "de $X en adelante". Below the table nothing is withheld.
 */
export function earningsScaleTaxAmount(
  lines: readonly EarningsScaleLine[],
  netAmount: number,
): number {
  const sorted = [...lines].sort((left, right) => left.toAmount - right.toAmount);
  const bracket = sorted.find(
    (line) =>
      earningsScaleLineFromAmount(sorted, line.toAmount) <= netAmount && netAmount < line.toAmount,
  );
  if (!bracket) {
    const highest = sorted[sorted.length - 1];
    if (!highest || netAmount < highest.toAmount) return 0;
    const from = earningsScaleLineFromAmount(sorted, highest.toAmount);
    const fixed = earningsScaleLineFixedAmount(sorted, highest.toAmount);
    return ((netAmount - from) * highest.percentage) / 100 + fixed;
  }
  const from = earningsScaleLineFromAmount(sorted, bracket.toAmount);
  const fixed = earningsScaleLineFixedAmount(sorted, bracket.toAmount);
  return ((netAmount - from) * bracket.percentage) / 100 + fixed;
}
