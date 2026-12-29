import { describe, expect, test } from 'bun:test';

import type { PriceDifferenceLineVals } from '../index';
import { applySubcontractPriceDifference, selectDoneSubcontractProductionIds } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/account_move.py:7-46.
// Odoo cases: test_mrp_subcontracting_purchase.py:538-580
// (test_subcontracting_resupply_price_diff: price diff credit 20) and
// :582-640 (test_subcontracting_multi_currency_price_diff: credit 10).

const unit = { id: 1n, factor: 1, relativeFactor: 1 };
const baseInput = {
  lineId: 10n,
  purchaseLineId: 20n as bigint | null,
  lineUom: unit,
  lineQuantity: 1,
  directionSign: 1,
  currencyRounding: 0.01,
  uomDigits: 2,
};

function priceDiffVals(
  balance: number,
  cogsOriginId: bigint | null = 10n,
): PriceDifferenceLineVals[] {
  return [
    { cogs_origin_id: cogsOriginId ?? undefined, balance, account_id: 1n },
    { cogs_origin_id: cogsOriginId ?? undefined, balance: -balance, account_id: 2n },
  ];
}

describe('applySubcontractPriceDifference (account_move.py:7-35)', () => {
  test('apportions signed component cost over produced quantity (Odoo credit 20)', () => {
    // PO of 2 finished at 50, standard 100, components 10 + 20 each (raw value -60),
    // 2 produced units, bill of 1 unit: credit = 50 - 60 / 2 = 20.
    const result = applySubcontractPriceDifference({
      ...baseInput,
      linesVals: priceDiffVals(-50),
      costMethod: 'standard',
      componentsCost: -60,
      doneProductions: [{ uom: unit, qtyProducing: 2 }],
    });
    expect(result[0].balance).toBe(-20);
    expect(result[1].balance).toBe(20);
  });

  test('keeps the supplier price difference in the other currency (Odoo credit 10)', () => {
    // 1 finished at 120 MC / 2 = 60 USD, standard 100, raw value -30.
    const result = applySubcontractPriceDifference({
      ...baseInput,
      linesVals: priceDiffVals(-40),
      costMethod: 'standard',
      componentsCost: -30,
      doneProductions: [{ uom: unit, qtyProducing: 1 }],
    });
    expect(result[0].balance).toBe(-10);
    expect(result[1].balance).toBe(10);
  });

  test('converts production UoM to the line UoM without rounding', () => {
    const dozen = { id: 2n, factor: 12, relativeFactor: 12 };
    const result = applySubcontractPriceDifference({
      ...baseInput,
      linesVals: priceDiffVals(-10),
      costMethod: 'standard',
      componentsCost: -120,
      doneProductions: [{ uom: dozen, qtyProducing: 1 }],
    });
    expect(result[0].balance).toBe(0);
    expect(result[1].balance).toBe(0);
  });

  test('skips non-standard cost methods and lines without a purchase line', () => {
    const vals = priceDiffVals(-50);
    expect(
      applySubcontractPriceDifference({
        ...baseInput,
        linesVals: vals,
        costMethod: 'fifo',
        componentsCost: -60,
        doneProductions: [{ uom: unit, qtyProducing: 2 }],
      }),
    ).toEqual(vals);
    expect(
      applySubcontractPriceDifference({
        ...baseInput,
        linesVals: vals,
        purchaseLineId: null,
        costMethod: 'standard',
        componentsCost: -60,
        doneProductions: [{ uom: unit, qtyProducing: 2 }],
      }),
    ).toEqual(vals);
  });

  test('skips when no line matches, quantity is zero, or delta rounds to zero', () => {
    const vals = priceDiffVals(-50);
    expect(
      applySubcontractPriceDifference({
        ...baseInput,
        linesVals: vals,
        costMethod: 'standard',
        componentsCost: -60,
        doneProductions: [],
      }),
    ).toEqual(vals);
    expect(
      applySubcontractPriceDifference({
        ...baseInput,
        linesVals: priceDiffVals(-50, 99n),
        costMethod: 'standard',
        componentsCost: -60,
        doneProductions: [{ uom: unit, qtyProducing: 2 }],
      }),
    ).toEqual(priceDiffVals(-50, 99n));
    expect(
      applySubcontractPriceDifference({
        ...baseInput,
        linesVals: vals,
        costMethod: 'standard',
        componentsCost: -0.001,
        doneProductions: [{ uom: unit, qtyProducing: 2 }],
      }),
    ).toEqual(vals);
  });

  test('does not mutate the caller line vals', () => {
    const vals = priceDiffVals(-50);
    applySubcontractPriceDifference({
      ...baseInput,
      linesVals: vals,
      costMethod: 'standard',
      componentsCost: -60,
      doneProductions: [{ uom: unit, qtyProducing: 2 }],
    });
    expect(vals[0].balance).toBe(-50);
  });
});

describe('selectDoneSubcontractProductionIds (account_move.py:37-46)', () => {
  test('takes done productions of purchase documents only', () => {
    expect(
      selectDoneSubcontractProductionIds([
        {
          isPurchaseDocument: true,
          productionIds: [
            { id: 1n, state: 'done' },
            { id: 2n, state: 'progress' },
          ],
        },
        { isPurchaseDocument: false, productionIds: [{ id: 3n, state: 'done' }] },
      ]),
    ).toEqual([1n]);
  });

  test('deduplicates production ids across posted bills', () => {
    expect(
      selectDoneSubcontractProductionIds([
        { isPurchaseDocument: true, productionIds: [{ id: 1n, state: 'done' }] },
        {
          isPurchaseDocument: true,
          productionIds: [
            { id: 1n, state: 'done' },
            { id: 2n, state: 'done' },
          ],
        },
      ]),
    ).toEqual([1n, 2n]);
  });
});
