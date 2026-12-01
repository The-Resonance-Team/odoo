// `round_globally` in `computeAll` and `getTaxDetails`: the raw amounts are not rounded per line.
import { describe, expect, test } from 'bun:test';

import {
  computeAll,
  computeBaseLinesTaxDetails,
  getTaxDetails,
  type BaseLineInput,
  type TaxInput,
} from '@odoo/pkg-tax';

import { company, USD } from './document-helpers';

const percent = (id: number, amount: number): TaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  includeBaseAmount: false,
});

describe('round_globally', () => {
  const input = { priceUnit: 12.12, quantity: 12.12, taxes: [percent(1, 23)] };

  test('getTaxDetails keeps the raw base and tax amount', () => {
    const perLine = getTaxDetails({ ...input, roundingMethod: 'round_per_line' });
    const globally = getTaxDetails({ ...input, roundingMethod: 'round_globally' });
    expect(perLine.taxesData[0]!.baseAmount).toBe(146.89);
    expect(globally.taxesData[0]!.baseAmount).toBe(12.12 * 12.12);
    expect(globally.taxesData[0]!.taxAmount).toBe((12.12 * 12.12 * 23) / 100.0);
    expect(globally.totalExcluded).toBe(12.12 * 12.12);
  });

  test('computeAll no longer throws and rounds only the totals', () => {
    const r = computeAll({ ...input, roundingMethod: 'round_globally' });
    expect(r.totalExcluded).toBe(146.89);
    expect(r.totalIncluded).toBe(180.68);
    expect(r.taxesData[0]!.taxAmount).toBe(33.79);
    expect(r.taxesData[0]!.baseAmount).toBe(12.12 * 12.12);
  });

  test('getTaxDetails reports the subsequent taxes of an include_base_amount tax', () => {
    const first = { ...percent(1, 20), sequence: -1, includeBaseAmount: true };
    const details = getTaxDetails({
      priceUnit: 100,
      quantity: 1,
      roundingMethod: 'round_per_line',
      taxes: [first, percent(2, 18)],
    });
    expect(details.taxesData.map((d) => d.taxes.map((t) => t.id))).toEqual([[2], []]);
    expect(details.taxesData.map((d) => d.baseAmount)).toEqual([100, 120]);
  });
});

describe('normalization of `_prepare_base_line_for_taxes_computation`', () => {
  const line = { id: 0, taxes: [], currency: USD, rate: 1.0, priceUnit: 5, quantity: 1 };
  const run = (extra: Partial<BaseLineInput>) =>
    computeBaseLinesTaxDetails([{ ...line, ...extra }], company('round_globally'))[0]!;

  test('a -0 price unit, quantity or discount gives +0 amounts', () => {
    for (const extra of [
      { priceUnit: -0 },
      { quantity: -0 },
      { priceUnit: -0, quantity: 3, discount: -0 },
    ]) {
      const result = run(extra);
      expect(Object.is(result.taxDetails.rawTotalExcluded, 0)).toBe(true);
      expect(Object.is(result.taxDetails.rawTotalIncludedCurrency, 0)).toBe(true);
      expect(Object.is(result.priceUnit, 0) || result.priceUnit === 5).toBe(true);
    }
  });

  test('rate 0 is 1.0, a rate of -0 too', () => {
    for (const rate of [0, -0]) {
      expect(run({ rate, priceUnit: 7.5 }).taxDetails.rawTotalExcluded).toBe(7.5);
    }
    expect(run({ rate: 2, priceUnit: 7.5 }).taxDetails.rawTotalExcluded).toBe(3.75);
  });
});
