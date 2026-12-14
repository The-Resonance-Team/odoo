import { describe, expect, test } from 'bun:test';

import { buildLotCostUpdate, computeLotStandardPriceUpdate, computeLotValue } from '../stock-lot';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_lot.py.

describe('computeLotValue (stock_lot.py:24-64)', () => {
  test('a standard-cost lot is valued at its own price', () => {
    // test_lot_valuation.py::test_standard_lot_multi_in_out: 6 units at 10.
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'standard',
        qtyValued: 6,
        qtyAvailable: 6,
        standardPrice: 10,
      }),
    ).toEqual({ totalValue: 60, avgCost: 10 });
  });

  test('an average-cost lot takes its share of the AVCO value', () => {
    // test_lot_valuation.py::test_avco_lot_multi_in_out: lot1 15 units of a
    // 225 total, lot2 10 units of a 200 total.
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'average',
        qtyValued: 15,
        qtyAvailable: 15,
        standardPrice: 10,
        avcoValue: 225,
      }),
    ).toEqual({ totalValue: 225, avgCost: 15 });
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'average',
        qtyValued: 10,
        qtyAvailable: 10,
        standardPrice: 10,
        avcoValue: 200,
      }),
    ).toEqual({ totalValue: 200, avgCost: 20 });
  });

  test('a FIFO lot takes its share of the FIFO value', () => {
    // test_lot_valuation.py::test_fifo_lot_multi_in_out: lot1 keeps 5 units
    // at 20 after the 15-unit delivery.
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'fifo',
        qtyValued: 5,
        qtyAvailable: 5,
        standardPrice: 10,
        fifoValue: 100,
      }),
    ).toEqual({ totalValue: 100, avgCost: 20 });
  });

  test('scale by the lot share of the available quantity', () => {
    // _compute_value divides the product-level run by qty_available and
    // multiplies by the lot quantity.
    const value = computeLotValue({
      lotValuated: true,
      costMethod: 'average',
      qtyValued: 3,
      qtyAvailable: 6,
      standardPrice: 10,
      avcoValue: 120,
    });
    expect(value.totalValue).toBe(60);
    expect(value.avgCost).toBe(20);
  });

  test('no available quantity falls back to the standard price branch', () => {
    // The Odoo condition is `cost_method == 'standard' or is_zero(qty_available)`.
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'average',
        qtyValued: 2,
        qtyAvailable: 0,
        standardPrice: 7,
        avcoValue: 999,
      }),
    ).toEqual({ totalValue: 14, avgCost: 7 });
  });

  test('a non-valuated lot or a zero quantity contributes nothing', () => {
    // test_lot_valuation.py::test_disable_lot_valuation: values go to zero.
    expect(
      computeLotValue({
        lotValuated: false,
        costMethod: 'average',
        qtyValued: 5,
        qtyAvailable: 5,
        standardPrice: 10,
        avcoValue: 50,
      }),
    ).toEqual({ totalValue: 0, avgCost: 0 });
    expect(
      computeLotValue({
        lotValuated: true,
        costMethod: 'average',
        qtyValued: 0,
        qtyAvailable: 5,
        standardPrice: 10,
        avcoValue: 50,
      }),
    ).toEqual({ totalValue: 0, avgCost: 0 });
  });

  test('convert the value to the company currency', () => {
    // test_lot_valuation.py::test_value_multicompanies: the same lot in two
    // companies is summed after conversion.
    const value = computeLotValue({
      lotValuated: true,
      costMethod: 'standard',
      qtyValued: 5,
      qtyAvailable: 5,
      standardPrice: 5,
      currencyFactor: 2,
    });
    expect(value.totalValue).toBe(50);
    expect(value.avgCost).toBe(10);
  });
});

describe('computeLotStandardPriceUpdate (stock_lot.py:83-97)', () => {
  test('a standard-cost lot inherits the product price only when empty', () => {
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: true,
        costMethod: 'standard',
        productStandardPrice: 10,
        lotStandardPrice: 0,
      }),
    ).toBe(10);
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: true,
        costMethod: 'standard',
        productStandardPrice: 10,
        lotStandardPrice: 4,
      }),
    ).toBe(4);
  });

  test('average and FIFO lots take the run unit cost', () => {
    // test_lot_valuation.py::test_change_standard_price / test_fifo_lot_valuated.
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: true,
        costMethod: 'average',
        productStandardPrice: 10,
        lotStandardPrice: 5,
        avcoValue: 8,
      }),
    ).toBe(8);
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: true,
        costMethod: 'fifo',
        productStandardPrice: 10,
        lotStandardPrice: 50,
        fifoValue: 20,
      }),
    ).toBe(20);
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: true,
        costMethod: 'fifo',
        productStandardPrice: 10,
        lotStandardPrice: 50,
      }),
    ).toBe(50);
  });

  test('a non-valuated lot keeps its price', () => {
    expect(
      computeLotStandardPriceUpdate({
        lotValuated: false,
        costMethod: 'average',
        productStandardPrice: 10,
        lotStandardPrice: 5,
        avcoValue: 8,
      }),
    ).toBe(5);
  });
});

describe('buildLotCostUpdate (stock_lot.py:99-128)', () => {
  test('an average-cost lot price change produces a product.value row', () => {
    // test_lot_valuation.py::test_change_lot_cost: lot1 price 5 -> 10 on 3 units.
    expect(
      buildLotCostUpdate({
        costMethod: 'average',
        oldPrice: 5,
        newPrice: 10,
        quantity: 3,
        lotName: 'lot1',
        userName: 'Test User',
      }),
    ).toEqual({
      quantity: 3,
      oldCost: 5,
      newCost: 10,
      oldValue: 15,
      newValue: 30,
      value: 10,
      description: 'lot1 cost update from 5 to 10 for 3 by Test User',
    });
  });

  test('no row without an actual average-cost change', () => {
    const base = {
      oldPrice: 5,
      newPrice: 10,
      quantity: 3,
      lotName: 'lot1',
      userName: 'Test User',
    };
    expect(buildLotCostUpdate({ ...base, costMethod: 'average', newPrice: 5 })).toBeNull();
    expect(buildLotCostUpdate({ ...base, costMethod: 'standard' })).toBeNull();
    expect(buildLotCostUpdate({ ...base, costMethod: 'fifo' })).toBeNull();
  });
});
