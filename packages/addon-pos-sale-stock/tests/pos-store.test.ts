// Odoo 20 source:
// odoo-old/addons/pos_sale_stock/static/src/app/services/pos_store.js
// and static/src/app/models/pos_order_line.js.
// Odoo cases: pos_sale_stock/static/tests/unit/scenarios/pos_sale_stock_flow.test.js.
import { describe, expect, test } from 'bun:test';

import {
  initPosLoadState,
  planLoadedLots,
  planSplitSaleOrderLine,
  resolveOrderShippingDate,
} from '../index';

describe('initPosLoadState (initLoadState, pos_store.js:87-93)', () => {
  test('the super state is kept and both lot flags start false', () => {
    expect(initPosLoadState({ other: 1, useLoadedLots: true })).toEqual({
      other: 1,
      useLoadedLots: false,
      userWasAskedAboutLoadedLots: false,
    });
  });
});

describe('planLoadedLots (updateSOLines, pos_store.js:7-31)', () => {
  const base = {
    tracking: 'serial',
    useCreateLots: false,
    useExistingLots: true,
    lotNames: ['1001', '1002'],
    state: { useLoadedLots: false, userWasAskedAboutLoadedLots: false },
  };

  test('the dialog is asked once for tracked products with lots', () => {
    // test_settle_order_with_lot: the SN/Lots of the sale order are loaded.
    expect(planLoadedLots(base)).toEqual({
      askDialog: true,
      state: base.state,
      newPackLotLines: null,
    });
  });

  test('accepting the dialog loads every lot as a pack lot line', () => {
    expect(planLoadedLots({ ...base, dialogAnswer: true })).toEqual({
      askDialog: false,
      state: { useLoadedLots: true, userWasAskedAboutLoadedLots: true },
      newPackLotLines: [{ lot_name: '1001' }, { lot_name: '1002' }],
    });
  });

  test('discarding the dialog leaves the line without lot', () => {
    // test_multiple_lots_sale_order_2: discarding the SN/Lots leaves the line without lot.
    expect(planLoadedLots({ ...base, dialogAnswer: false })).toEqual({
      askDialog: false,
      state: { useLoadedLots: false, userWasAskedAboutLoadedLots: true },
      newPackLotLines: null,
    });
  });

  test('an already answered state is not asked again', () => {
    expect(
      planLoadedLots({
        ...base,
        state: { useLoadedLots: true, userWasAskedAboutLoadedLots: true },
      }),
    ).toEqual({
      askDialog: false,
      state: { useLoadedLots: true, userWasAskedAboutLoadedLots: true },
      newPackLotLines: [{ lot_name: '1001' }, { lot_name: '1002' }],
    });
  });

  test('untracked products, a picking type without lots or no lots do nothing', () => {
    expect(planLoadedLots({ ...base, tracking: 'none' }).askDialog).toBe(false);
    expect(planLoadedLots({ ...base, useExistingLots: false }).askDialog).toBe(false);
    expect(planLoadedLots({ ...base, lotNames: [] }).askDialog).toBe(false);
  });
});

describe('planSplitSaleOrderLine (splitSOLine, pos_store.js:32-86)', () => {
  const base = {
    tracking: 'lot',
    lotNames: ['LOT-1', 'LOT-2'],
    lotQtyByName: { 'LOT-1': 2, 'LOT-2': 1 },
    useLoadedLots: true,
    newLineQty: 3,
    newLinePriceUnit: 10,
    discount: 0,
    splitLines: [
      { tracking: 'lot', qty: 1 },
      { tracking: 'lot', qty: 1 },
      { tracking: 'lot', qty: 1 },
    ],
  };

  test('a non groupable lot line is split per lot', () => {
    // test_import_lot_groupable_and_non_groupable / test_multiple_lots_sale_order_3:
    // three lines of one unit, lots [LOT-1, LOT-1, LOT-2].
    expect(planSplitSaleOrderLine(base)).toEqual({
      deleteNewLine: true,
      assignments: [
        { splitLineIndex: 0, lotName: 'LOT-1' },
        { splitLineIndex: 1, lotName: 'LOT-1' },
        { splitLineIndex: 2, lotName: 'LOT-2' },
      ],
      createdLines: [],
    });
  });

  test('a lot quantity beyond the split lines creates a lot line', () => {
    expect(
      planSplitSaleOrderLine({
        ...base,
        lotNames: ['LOT-1'],
        lotQtyByName: { 'LOT-1': 3 },
        newLineQty: 1,
        splitLines: [{ tracking: 'lot', qty: 1 }],
      }),
    ).toEqual({
      deleteNewLine: true,
      assignments: [{ splitLineIndex: 0, lotName: 'LOT-1' }],
      createdLines: [{ qty: 2, priceUnit: 10, discount: 0, lotName: 'LOT-1' }],
    });
  });

  test('a quantity left over without lots creates a line without lot', () => {
    expect(
      planSplitSaleOrderLine({
        ...base,
        lotNames: ['LOT-1'],
        lotQtyByName: { 'LOT-1': 0.5 },
        newLineQty: 2,
        splitLines: [{ tracking: 'lot', qty: 1 }],
      }),
    ).toEqual({
      deleteNewLine: true,
      assignments: [{ splitLineIndex: 0, lotName: 'LOT-1' }],
      createdLines: [{ qty: 1, priceUnit: 10, discount: 0, lotName: null }],
    });
  });

  test('a remaining split line prevents the leftover line', () => {
    expect(
      planSplitSaleOrderLine({
        ...base,
        lotNames: ['LOT-1'],
        lotQtyByName: { 'LOT-1': 1 },
        newLineQty: 5,
        splitLines: [
          { tracking: 'lot', qty: 1 },
          { tracking: 'lot', qty: 1 },
        ],
      }).createdLines,
    ).toEqual([]);
  });

  test('a changed price is kept: the split line price is never reassigned', () => {
    // test_settle_changed_price_with_lots: the price of a lot tracked line is not reset.
    expect(
      planSplitSaleOrderLine({
        ...base,
        lotNames: ['LOT-PRICE'],
        lotQtyByName: { 'LOT-PRICE': 1 },
        newLineQty: 1,
        newLinePriceUnit: 120,
        splitLines: [{ tracking: 'lot', qty: 1 }],
      }),
    ).toEqual({
      deleteNewLine: true,
      assignments: [{ splitLineIndex: 0, lotName: 'LOT-PRICE' }],
      createdLines: [],
    });
  });

  test('nothing is planned for a non lot product, no loaded lots or no lot names', () => {
    const empty = { deleteNewLine: false, assignments: [], createdLines: [] };
    expect(planSplitSaleOrderLine({ ...base, tracking: 'serial' })).toEqual(empty);
    expect(planSplitSaleOrderLine({ ...base, useLoadedLots: false })).toEqual(empty);
    expect(planSplitSaleOrderLine({ ...base, lotNames: [] })).toEqual(empty);
  });
});

describe('resolveOrderShippingDate (setup, pos_order_line.js:4-14)', () => {
  const date = new Date('2026-01-01T00:00:00Z');

  test('the linked sale order shipping date overrides', () => {
    expect(resolveOrderShippingDate(null, date)).toBe(date);
  });

  test('a missing origin date keeps the current one', () => {
    expect(resolveOrderShippingDate(date, null)).toBe(date);
    expect(resolveOrderShippingDate(date, undefined)).toBe(date);
    expect(resolveOrderShippingDate(null, null)).toBeNull();
  });
});
