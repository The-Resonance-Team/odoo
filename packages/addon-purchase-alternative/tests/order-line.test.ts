import { describe, expect, test } from 'bun:test';

import {
  computePriceTotalCc,
  getTenderBestLines,
  planChooseLines,
  planClearQuantities,
} from '../index';

import type { TenderLine } from '../index';
import type { UnitOfMeasure } from '@odoo/addon-uom';

// Odoo 20 source: odoo-old/addons/purchase_alternative/models/purchase.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/purchase_alternative/tests/test_purchase_alternative.py.

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

const tenderLine = (overrides: Partial<TenderLine> = {}): TenderLine => ({
  id: 1,
  productId: 9,
  productQty: 5,
  priceTotalCc: 250,
  uom: dozen,
  productUom: unit,
  datePlanned: '2026-12-24 10:00:00',
  state: 'draft',
  ...overrides,
});

describe('computePriceTotalCc (_compute_price_total_cc, :178-181)', () => {
  // test_12_alternative_po_line_different_currency: an 80 EUR subtotal at
  // rate 0.5 is 160 in the USD company currency.
  test('divides the subtotal by the order currency rate', () => {
    expect(computePriceTotalCc(80, 0.5)).toBe(160);
    expect(computePriceTotalCc(100, 1)).toBe(100);
  });

  test('a zero rate is a division by zero like Python', () => {
    expect(() => computePriceTotalCc(80, 0)).toThrow();
  });
});

describe('getTenderBestLines (get_tender_best_lines, :113-163)', () => {
  // test_07_alternative_purchases_wizards: the alternative is cheaper and the
  // original has the earlier planned date.
  test('picks the cheapest, earliest and lowest unit-price line per product', () => {
    const best = getTenderBestLines([
      tenderLine({ id: 1, datePlanned: '2026-12-24 10:00:00' }),
      tenderLine({ id: 2, priceTotalCc: 200, datePlanned: '2026-12-25 10:00:00' }),
    ]);
    expect(best).toEqual({
      bestPriceIds: [2],
      bestDateIds: [1],
      bestPriceUnitIds: [2],
    });
  });

  // test_07 third flow: the alternative is in units, 10 units at 400 total:
  // the unit price 40 is higher than 250 / 5 dozens converted (4.1667).
  test('compares unit prices in the product unit, not the line unit', () => {
    const best = getTenderBestLines([
      tenderLine({ id: 1 }),
      tenderLine({ id: 2, uom: unit, productQty: 10, priceTotalCc: 400 }),
    ]);
    expect(best.bestPriceIds).toEqual([1]);
    expect(best.bestPriceUnitIds).toEqual([1]);
  });

  // test_12: the EUR line's 160 company-currency subtotal is above the USD
  // line's 100, and both share the same date.
  test('compares company-currency subtotals across vendor currencies', () => {
    const eurLine = tenderLine({
      id: 2,
      priceTotalCc: computePriceTotalCc(80, 0.5),
      uom: unit,
      productQty: 1,
    });
    const usdLine = tenderLine({ id: 1, priceTotalCc: 100, uom: unit, productQty: 1 });
    const best = getTenderBestLines([eurLine, usdLine]);
    expect(best.bestPriceIds).toEqual([1]);
    expect(best.bestDateIds).toEqual([1, 2]);
    expect(best.bestPriceUnitIds).toEqual([1]);
  });

  test('ties keep every best line', () => {
    const best = getTenderBestLines([tenderLine({ id: 1 }), tenderLine({ id: 2 })]);
    expect(best).toEqual({
      bestPriceIds: [1, 2],
      bestDateIds: [1, 2],
      bestPriceUnitIds: [1, 2],
    });
  });

  test('skips cancelled and confirmed lines and lines without quantity or subtotal', () => {
    const best = getTenderBestLines([
      tenderLine({ id: 1, state: 'purchase' }),
      tenderLine({ id: 2, state: 'cancel' }),
      tenderLine({ id: 3, productQty: 0 }),
      tenderLine({ id: 4, priceTotalCc: 0 }),
      tenderLine({ id: 5 }),
    ]);
    expect(best).toEqual({
      bestPriceIds: [5],
      bestDateIds: [5],
      bestPriceUnitIds: [5],
    });
  });

  test('tracks each product independently', () => {
    const best = getTenderBestLines([
      tenderLine({ id: 1, productId: 9 }),
      tenderLine({ id: 2, productId: 10, priceTotalCc: 100 }),
      tenderLine({ id: 3, productId: 10, priceTotalCc: 120 }),
    ]);
    expect(best.bestPriceIds).toEqual([1, 2]);
    expect(best.bestDateIds).toEqual([1, 2, 3]);
    expect(best.bestPriceUnitIds).toEqual([1, 2]);
  });

  test('no lines gives empty best lists', () => {
    expect(getTenderBestLines([])).toEqual({
      bestPriceIds: [],
      bestDateIds: [],
      bestPriceUnitIds: [],
    });
  });
});

describe('planClearQuantities (action_clear_quantities, :183-196)', () => {
  test('clears RFQ lines and notifies about locked ones', () => {
    expect(
      planClearQuantities([
        { id: 1, state: 'draft' },
        { id: 2, state: 'purchase' },
        { id: 3, state: 'cancel' },
      ]),
    ).toEqual({
      zeroedLineIds: [1],
      notification: {
        title: 'Some not cleared',
        message: 'Some quantities were not cleared because their status is not a RFQ status.',
      },
    });
  });

  test('all clearable lines give no notification', () => {
    expect(
      planClearQuantities([
        { id: 1, state: 'draft' },
        { id: 2, state: 'sent' },
        { id: 3, state: 'to approve' },
      ]),
    ).toEqual({ zeroedLineIds: [1, 2, 3], notification: null });
  });

  test('no clearable line still notifies', () => {
    expect(planClearQuantities([{ id: 1, state: 'cancel' }])).toEqual({
      zeroedLineIds: [],
      notification: {
        title: 'Some not cleared',
        message: 'Some quantities were not cleared because their status is not a RFQ status.',
      },
    });
  });
});

describe('planChooseLines (action_choose, :198-210)', () => {
  // test_09_alternative_po_line_price_unit: choosing the cheaper alternative
  // line zeroes the original line's quantity; the price unit is not touched.
  test('clears the other lines of the chosen products', () => {
    const plan = planChooseLines({
      relatedLines: [
        { id: 1, productId: 9, productQty: 1, state: 'draft' },
        { id: 2, productId: 9, productQty: 1, state: 'draft' },
      ],
      chosenProductIds: [9],
      chosenLineIds: [2],
    });
    expect(plan).toEqual({ kind: 'clear', zeroedLineIds: [1], notification: null });
  });

  test('nothing to clear when only the chosen line matches', () => {
    const plan = planChooseLines({
      relatedLines: [{ id: 2, productId: 9, productQty: 1, state: 'draft' }],
      chosenProductIds: [9],
      chosenLineIds: [2],
    });
    expect(plan).toEqual({
      kind: 'nothing',
      notification: { title: 'Nothing to clear', message: 'There are no quantities to clear.' },
    });
  });

  test('other products and empty quantities are left alone', () => {
    const plan = planChooseLines({
      relatedLines: [
        { id: 1, productId: 10, productQty: 1, state: 'draft' },
        { id: 2, productId: 9, productQty: 0, state: 'draft' },
      ],
      chosenProductIds: [9],
      chosenLineIds: [3],
    });
    expect(plan.kind).toBe('nothing');
  });

  test('a locked candidate keeps its quantity but is reported', () => {
    const plan = planChooseLines({
      relatedLines: [{ id: 1, productId: 9, productQty: 1, state: 'purchase' }],
      chosenProductIds: [9],
      chosenLineIds: [2],
    });
    expect(plan.kind).toBe('clear');
    if (plan.kind === 'clear') {
      expect(plan.zeroedLineIds).toEqual([]);
      expect(plan.notification?.title).toBe('Some not cleared');
    }
  });
});
