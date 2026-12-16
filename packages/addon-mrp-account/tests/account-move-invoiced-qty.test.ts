import { describe, expect, test } from 'bun:test';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeWipProductionCount, expandInvoicedQtyPerProduct } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/account_move.py:51-67.
// Odoo cases: test_valuation_layers.py:516-612 (a kit invoice line is valued
// through its components) and test_mrp_account.py:179-216 (a product becomes
// a kit after the delivery).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

function line(id: bigint, productId: bigint, productQty: number, uom: UnitOfMeasure): BomLineRef {
  return {
    id,
    sequence: 10,
    productId,
    productQty,
    uom,
    operationId: null,
    childBomId: null,
    childBomType: null,
    productType: 'product',
  };
}

function bom(
  id: bigint,
  productQty: number,
  uom: UnitOfMeasure,
  lines: readonly BomLineRef[],
): BomRef {
  return { id, productQty, uom, lines };
}

describe('expandInvoicedQtyPerProduct (account_move.py:51-67)', () => {
  test('a product without a phantom BoM keeps its quantity', () => {
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[1n, 5]]),
        phantomBomsByProduct: new Map(),
        productUomByProductId: new Map([[1n, unit]]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[1n, 5]]));
  });

  test('a kit is replaced by its exploded components', () => {
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[2n, 2]]),
        phantomBomsByProduct: new Map([[2n, bom(100n, 1, unit, [line(1n, 3n, 3, unit)])]]),
        productUomByProductId: new Map([
          [2n, unit],
          [3n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[3n, 6]]));
  });

  test('the invoice quantity is converted to the BoM UoM without rounding', () => {
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[2n, 12]]),
        phantomBomsByProduct: new Map([[2n, bom(100n, 1, dozen, [line(1n, 3n, 5, unit)])]]),
        productUomByProductId: new Map([
          [2n, unit],
          [3n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[3n, 5]]));
  });

  test('a component is converted to its product UoM and rounded at the Product Unit precision', () => {
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[2n, 1]]),
        phantomBomsByProduct: new Map([[2n, bom(100n, 1, unit, [line(1n, 3n, 1, dozen)])]]),
        productUomByProductId: new Map([
          [2n, unit],
          [3n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[3n, 12]]));
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[2n, 1]]),
        phantomBomsByProduct: new Map([[2n, bom(100n, 1, unit, [line(1n, 3n, 1.006, unit)])]]),
        productUomByProductId: new Map([
          [2n, unit],
          [3n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[3n, 1.01]]));
  });

  test('nested kits are exploded with the phantom BoM map', () => {
    const root = bom(100n, 1, unit, [line(1n, 4n, 1, unit)]);
    const nested = bom(200n, 1, unit, [line(2n, 5n, 2, unit)]);
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([[2n, 1]]),
        phantomBomsByProduct: new Map([[2n, root]]),
        phantomBomsForExplode: new Map([[4n, nested]]),
        productUomByProductId: new Map([
          [2n, unit],
          [5n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[5n, 2]]));
  });

  test('quantities of several invoice lines accumulate per component', () => {
    expect(
      expandInvoicedQtyPerProduct({
        invoicedQtyByProduct: new Map([
          [2n, 1],
          [6n, 1],
        ]),
        phantomBomsByProduct: new Map([
          [2n, bom(100n, 1, unit, [line(1n, 3n, 1, unit)])],
          [6n, bom(101n, 1, unit, [line(2n, 3n, 1, unit)])],
        ]),
        productUomByProductId: new Map([
          [2n, unit],
          [3n, unit],
          [6n, unit],
        ]),
        uomDigits: 2,
      }),
    ).toEqual(new Map([[3n, 2]]));
  });
});

describe('computeWipProductionCount (account_move.py:23-26)', () => {
  test('counts the linked manufacturing orders', () => {
    expect(computeWipProductionCount([1n, 2n])).toBe(2);
    expect(computeWipProductionCount([])).toBe(0);
  });
});
