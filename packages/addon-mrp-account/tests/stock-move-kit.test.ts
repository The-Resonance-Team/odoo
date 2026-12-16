import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeKitPriceUnit, computeQtyPerKitByLine } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/stock_move.py:54-95.
// Odoo cases: test_valuation_layers.py:339-365 (kit receipt) and
// test_mrp_account.py:179-216 (delivery after a product becomes a kit).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

describe('computeQtyPerKitByLine (stock_move.py:80-85)', () => {
  test('component quantities are per one kit and repeated lines accumulate', () => {
    const quantities = computeQtyPerKitByLine({
      lines: [
        { lineId: 10n, qty: 4, lineUom: unit, productUom: unit },
        { lineId: 10n, qty: 2, lineUom: unit, productUom: unit },
      ],
      rootBomUom: unit,
      rootBomProductQty: 2,
      kitProductUom: unit,
    });
    expect(quantities.get(10n)).toBe(3);
  });

  test('line quantities are converted without rounding', () => {
    const quantities = computeQtyPerKitByLine({
      lines: [{ lineId: 11n, qty: 1, lineUom: dozen, productUom: unit }],
      rootBomUom: unit,
      rootBomProductQty: 2,
      kitProductUom: unit,
    });
    expect(quantities.get(11n)).toBe(6);
  });
});

describe('computeKitPriceUnit (stock_move.py:87-95)', () => {
  const base = {
    kitMoves: [
      { bomLineId: 10n, bomType: 'phantom' },
      { bomLineId: 11n, bomType: 'phantom' },
      { bomLineId: 12n, bomType: 'normal' },
    ],
    qtyPerKitByLine: new Map([
      [10n, 2],
      [11n, 1],
      [12n, 5],
    ]),
    componentPrices: new Map([
      [10n, 10],
      [11n, 5],
      [12n, 99],
    ]),
    storableByBomLineId: new Map([
      [10n, true],
      [11n, false],
      [12n, true],
    ]),
    includeConsumable: false,
  };

  test('storable kit components contribute their price times the kit quantity', () => {
    expect(computeKitPriceUnit(base)).toBe(20);
  });

  test('consumable components are included on demand', () => {
    expect(computeKitPriceUnit({ ...base, includeConsumable: true })).toBe(25);
  });

  test('no phantom kit move delegates to stock_account', () => {
    expect(
      computeKitPriceUnit({ ...base, kitMoves: [{ bomLineId: 12n, bomType: 'normal' }] }),
    ).toBeNull();
  });
});
