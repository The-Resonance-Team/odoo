import { describe, expect, test } from 'bun:test';

import {
  computeEarningsScale,
  computeEarningsScaleLine,
  earningsScaleLineFixedAmount,
  earningsScaleLineFromAmount,
  earningsScaleTaxAmount,
  type EarningsScaleLine,
} from '@odoo/addon-l10n-ar-withholding';

/** The `normal_scale` brackets of data/earnings_table_data.xml, in `to_amount` order. */
const NORMAL_SCALE: readonly EarningsScaleLine[] = [
  { toAmount: 8000, percentage: 5 },
  { toAmount: 16000, percentage: 9 },
  { toAmount: 24000, percentage: 12 },
  { toAmount: 32000, percentage: 15 },
  { toAmount: 48000, percentage: 19 },
  { toAmount: 64000, percentage: 23 },
  { toAmount: 96000, percentage: 27 },
  { toAmount: 999999999, percentage: 31 },
];

describe('earnings scale brackets', () => {
  test('a bracket starts where the previous one ends, the lowest at zero', () => {
    const scale = computeEarningsScale(NORMAL_SCALE);
    expect(scale.map((line) => line.fromAmount)).toEqual([
      0, 8000, 16000, 24000, 32000, 48000, 64000, 96000,
    ]);
  });

  test('the fixed amount accumulates what the lower brackets withhold', () => {
    expect(computeEarningsScale(NORMAL_SCALE).map((line) => line.fixedAmount)).toEqual([
      0, 400, 1120, 2080, 3280, 6320, 10000, 18640,
    ]);
  });

  test('to_amount order does not matter for the computed columns', () => {
    const shuffled = [NORMAL_SCALE[3]!, NORMAL_SCALE[0]!, NORMAL_SCALE[5]!];
    const line = computeEarningsScaleLine(shuffled[2]!, shuffled);
    expect(line.fromAmount).toBe(32000);
    // Only the brackets present in the scale accumulate: (8,000 * 5%) + (24,000 * 15%).
    expect(line.fixedAmount).toBe(4000);
  });

  test('equal tops chain from the strictly lower brackets only', () => {
    const lines: readonly EarningsScaleLine[] = [
      { toAmount: 1000, percentage: 10 },
      { toAmount: 1000, percentage: 20 },
    ];
    expect(earningsScaleLineFromAmount(lines, 1000)).toBe(0);
    expect(earningsScaleLineFixedAmount(lines, 1000)).toBe(0);
  });
});

describe('earnings scale tax amount', () => {
  test('a two-bracket scale applies the bracket percentage over its from amount', () => {
    const scale: readonly EarningsScaleLine[] = [
      { toAmount: 1000, percentage: 10 },
      { toAmount: 2000, percentage: 20 },
    ];
    // Odoo test_earnings_scale_above_the_last_bracket.
    expect(earningsScaleTaxAmount(scale, 500)).toBe(50);
    expect(earningsScaleTaxAmount(scale, 1500)).toBe(200);
    expect(earningsScaleTaxAmount(scale, 5000)).toBe(900);
  });

  test('the normal scale withholds like the Odoo payment tests', () => {
    // test_earnings_withholding_applied_with_scale: 30,000 - 10,000 non-taxable.
    expect(earningsScaleTaxAmount(NORMAL_SCALE, 20000)).toBe(1600);
    // Second payment: 70,000 accumulated - 10,000 non-taxable.
    expect(earningsScaleTaxAmount(NORMAL_SCALE, 60000)).toBe(9080);
  });

  test('a base above the last bracket is withheld at that bracket', () => {
    // "de $X en adelante": the last bracket fixed 18,640 + 31% of 4,000.
    expect(earningsScaleTaxAmount(NORMAL_SCALE, 100000)).toBe(19880);
  });

  test('the top of a bracket belongs to the next one', () => {
    const scale: readonly EarningsScaleLine[] = [
      { toAmount: 1000, percentage: 10 },
      { toAmount: 2000, percentage: 20 },
    ];
    // 1000 is not < 1000: the second bracket applies, 100 + 0.
    expect(earningsScaleTaxAmount(scale, 1000)).toBe(100);
  });

  test('below the table and without brackets nothing is withheld', () => {
    expect(earningsScaleTaxAmount(NORMAL_SCALE, -1)).toBe(0);
    expect(earningsScaleTaxAmount([], 500)).toBe(0);
  });
});
