// Port of `_normalize_target_factors` and `_distribute_delta_amount_smoothly`
// (odoo-old/addons/account/models/account_tax.py:1836-1938), the delta distribution of `round_globally`.
//
// Floating point: the operation order below is Odoo's. Every `sum()` goes through pythonSum in the same
// order as in Odoo (the compensated sum depends on it), `round()` is Python's half-to-even on the exact
// double, and `list.sort` is stable. Tests of Python truthiness use `!== 0`: JS treats NaN as falsy,
// Python does not.

import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { pyRound } from './py-round';
import { pythonSum } from './python-sum';

// `float(f"1e-{digits}")`, as literals: no `10 ** -digits` and no string conversion.
const PRECISION_ROUNDING = [
  1, 1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7, 1e-8, 1e-9, 1e-10, 1e-11, 1e-12, 1e-13, 1e-14, 1e-15,
  1e-16,
];

type IndexedFactor = readonly [index: number, factor: number];

interface NormalizedFactors {
  readonly plusFactors: readonly IndexedFactor[];
  readonly negFactors: readonly IndexedFactor[];
  readonly sumOfFactors: number;
  readonly plusSumOfFactors: number;
  readonly negSumOfFactors: number;
}

function normalizeTargetFactors(
  targetFactors: readonly number[],
  allowNegativeFactors: boolean,
): NormalizedFactors {
  const factors: IndexedFactor[] = targetFactors.map((factor, i) => [
    i,
    allowNegativeFactors ? factor : Math.abs(factor),
  ]);
  const plus = factors.filter((x) => x[1] >= 0);
  const neg = factors.filter((x) => x[1] < 0);
  // `sort(key=..., reverse=True)` and `sort(key=...)` are stable: ties keep the index order.
  plus.sort((a, b) => (a[1] > b[1] ? -1 : a[1] < b[1] ? 1 : 0));
  neg.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const sumOfFactors = pythonSum(factors.map((x) => x[1]));
  const plusSumOfFactors = pythonSum(plus.map((x) => x[1]));
  const negSumOfFactors = pythonSum(neg.map((x) => -x[1]));
  return {
    plusFactors: plus.map(([i, factor]): IndexedFactor => [
      i,
      plusSumOfFactors !== 0 ? factor / plusSumOfFactors : 1 / plus.length,
    ]),
    negFactors: neg.map(([i, factor]): IndexedFactor => [
      i,
      negSumOfFactors !== 0 ? factor / negSumOfFactors : 1 / neg.length,
    ]),
    sumOfFactors,
    plusSumOfFactors,
    negSumOfFactors,
  };
}

/**
 * Distributes `deltaAmount` across `targetFactors` (one weight per target) in units of
 * `10 ** -precisionDigits`, the biggest weight first. Returns one amount per factor.
 * `allowNegativeFactors` keeps the sign of the factors; otherwise their absolute value is used.
 */
export function distributeDeltaAmountSmoothly(
  precisionDigits: number,
  deltaAmount: number,
  targetFactors: readonly number[],
  allowNegativeFactors = false,
): number[] {
  if (targetFactors.length === 0) return [];

  const precisionRounding = PRECISION_ROUNDING[precisionDigits];
  if (!Number.isInteger(precisionDigits) || precisionRounding === undefined) {
    throw new Error(`precision_digits must be an integer from 0 to 16, got ${precisionDigits}`);
  }
  const amountsToDistribute: number[] = targetFactors.map(() => 0.0);
  if (floatIsZero(deltaAmount, { precisionDigits })) return amountsToDistribute;

  const sign = deltaAmount < 0.0 ? -1 : 1;
  const normalized = normalizeTargetFactors(targetFactors, allowNegativeFactors);
  const { sumOfFactors } = normalized;
  const plusDeltaFactor = sumOfFactors !== 0 ? normalized.plusSumOfFactors / sumOfFactors : 0.0;
  const negDeltaFactor = sumOfFactors !== 0 ? normalized.negSumOfFactors / sumOfFactors : 0.0;

  const passes: [
    signFactor: number,
    signedFactors: readonly IndexedFactor[],
    deltaFactor: number,
  ][] = [
    [1, normalized.plusFactors, plusDeltaFactor],
    [-1, normalized.negFactors, negDeltaFactor],
  ];
  for (const [signFactor, signedFactors, deltaFactor] of passes) {
    const nbOfErrors = pyRound(Math.abs((deltaAmount * deltaFactor) / precisionRounding));
    let remainingErrors = nbOfErrors;

    for (const [index, factor] of signedFactors) {
      if (remainingErrors === 0) break;
      const nbOfAmountToDistribute = Math.min(
        pyRound(signFactor * factor * nbOfErrors),
        remainingErrors,
      );
      remainingErrors -= nbOfAmountToDistribute;
      amountsToDistribute[index]! += signFactor * sign * nbOfAmountToDistribute * precisionRounding;
    }

    // The remaining units go to the biggest factors first, one each. Python raises IndexError when
    // there are more units than factors; never skip them.
    for (let i = 0; i < remainingErrors; i += 1) {
      const entry = signedFactors[i];
      if (entry === undefined) {
        throw new Error('delta distribution: more remaining units than factors (IndexError)');
      }
      amountsToDistribute[entry[0]]! += signFactor * sign * precisionRounding;
    }
  }
  return amountsToDistribute;
}
