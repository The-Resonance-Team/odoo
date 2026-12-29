import { describe, expect, test } from 'bun:test';

import {
  computeSubcontractExtraCostAmount,
  planSubcontractExtraCost,
  selectLastSubcontractDoneReceipt,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/mrp_production.py:18-74
// and stock_move.py:16-18, mrp_production.py:41-43.
// Odoo case: test_mrp_subcontracting_purchase.py:449-495
// (test_subcontracting_purchase_bill: balanced 120 / -120 extra cost entry).

const unit = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen = { id: 2n, factor: 12, relativeFactor: 12 };
const day = (d: number) => new Date(Date.UTC(2026, 0, d));

function receipt(id: bigint, date: Date, valueFromAccountMove: (qty: number) => number) {
  return {
    id,
    state: 'done',
    isSubcontract: true,
    hasPurchaseLine: true,
    createDate: date,
    valueFromAccountMove,
  };
}

describe('selectLastSubcontractDoneReceipt', () => {
  test('filters on done, is_subcontract and purchase_line_id', () => {
    expect(
      selectLastSubcontractDoneReceipt([
        { id: 1n, state: 'draft', isSubcontract: true, hasPurchaseLine: true, createDate: day(5) },
        { id: 2n, state: 'done', isSubcontract: false, hasPurchaseLine: true, createDate: day(6) },
        { id: 3n, state: 'done', isSubcontract: true, hasPurchaseLine: false, createDate: day(7) },
      ]),
    ).toBeNull();
  });

  test('picks the latest creation date, breaking ties by lowest id', () => {
    const earlier = receipt(1n, day(1), () => 10);
    const latest = receipt(5n, day(3), () => 120);
    const tieA = receipt(2n, day(3), () => 30);
    expect(selectLastSubcontractDoneReceipt([latest, earlier, tieA])?.id).toBe(2n);
    expect(selectLastSubcontractDoneReceipt([latest, earlier])?.id).toBe(5n);
  });
});

describe('computeSubcontractExtraCostAmount (mrp_production.py:37-50)', () => {
  test('sums the latest receipt valuation of done main-product finished moves', () => {
    expect(
      computeSubcontractExtraCostAmount({
        productionProductId: 100n,
        currencyRounding: 0.01,
        finishedMoves: [
          {
            id: 10n,
            state: 'done',
            productId: 100n,
            uom: unit,
            quantity: 2,
            productUom: unit,
            subcontractReceipts: [receipt(1n, day(1), (qty) => qty * 60)],
          },
          {
            id: 11n,
            state: 'draft',
            productId: 100n,
            uom: unit,
            quantity: 1,
            productUom: unit,
            subcontractReceipts: [receipt(2n, day(2), () => 999)],
          },
          {
            id: 12n,
            state: 'done',
            productId: 200n,
            uom: unit,
            quantity: 1,
            productUom: unit,
            subcontractReceipts: [receipt(3n, day(2), () => 999)],
          },
        ],
      }),
    ).toBe(120);
  });

  test('converts finished move quantity into the product UoM for the receipt resolver', () => {
    const values: number[] = [];
    computeSubcontractExtraCostAmount({
      productionProductId: 100n,
      currencyRounding: 0.01,
      finishedMoves: [
        {
          id: 10n,
          state: 'done',
          productId: 100n,
          uom: dozen,
          quantity: 1,
          productUom: unit,
          subcontractReceipts: [
            receipt(1n, day(1), (qty) => {
              values.push(qty);
              return qty * 10;
            }),
          ],
        },
      ],
    });
    expect(values).toEqual([12]);
  });

  test('returns zero when rounding makes the total zero', () => {
    expect(
      computeSubcontractExtraCostAmount({
        productionProductId: 100n,
        currencyRounding: 0.01,
        finishedMoves: [
          {
            id: 10n,
            state: 'done',
            productId: 100n,
            uom: unit,
            quantity: 1,
            productUom: unit,
            subcontractReceipts: [receipt(1n, day(1), () => 0.001)],
          },
        ],
      }),
    ).toBe(0);
  });
});

describe('planSubcontractExtraCost (mrp_production.py:24-74)', () => {
  const base = {
    hasExtraMove: false,
    costMethod: 'fifo' as const,
    valuation: 'real_time' as const,
    hasProductionLocationValuationAccount: true,
    hasStockValuationAccount: true,
    journalId: 7n,
    productionLocationValuationAccountId: 11n,
    stockValuationAccountId: 12n,
    productId: 100n,
    date: '2026-01-01',
    description: 'MO001 - Subcontracting',
    amount: 120,
  };

  test('plans a balanced entry moving the billed charge out of stock valuation', () => {
    expect(planSubcontractExtraCost(base)).toEqual({
      journal_id: 7n,
      date: '2026-01-01',
      ref: 'MO001 - Subcontracting',
      move_type: 'entry',
      line_ids: [
        { name: 'MO001 - Subcontracting', product_id: 100n, account_id: 11n, balance: 120 },
        { name: 'MO001 - Subcontracting', product_id: 100n, account_id: 12n, balance: -120 },
      ],
    });
  });

  test('skips when an extra entry already exists, cost is standard or amount is zero', () => {
    expect(planSubcontractExtraCost({ ...base, hasExtraMove: true })).toBeNull();
    expect(planSubcontractExtraCost({ ...base, costMethod: 'standard' })).toBeNull();
    expect(planSubcontractExtraCost({ ...base, amount: 0 })).toBeNull();
  });

  test('skips when valuation is not real time or an account is missing', () => {
    expect(planSubcontractExtraCost({ ...base, valuation: 'periodic' })).toBeNull();
    expect(
      planSubcontractExtraCost({ ...base, hasProductionLocationValuationAccount: false }),
    ).toBeNull();
    expect(planSubcontractExtraCost({ ...base, hasStockValuationAccount: false })).toBeNull();
  });
});
