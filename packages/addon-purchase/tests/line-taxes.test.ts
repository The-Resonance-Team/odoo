// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order_line.py:192-199
// (_compute_tax_id).
import { describe, expect, test } from 'bun:test';

import { computePurchaseLineTaxIds } from '../index';

describe('computePurchaseLineTaxIds (_compute_tax_id, purchase_order_line.py:193-199)', () => {
  test('a product with supplier taxes keeps them without a fiscal position', () => {
    expect(
      computePurchaseLineTaxIds({
        productTaxIds: [1, 2],
        fiscalPosition: null,
      }),
    ).toEqual([1, 2]);
  });

  test('a product with no supplier taxes gets none (no company default tax)', () => {
    // Unlike sale there is no company purchase tax fallback.
    expect(
      computePurchaseLineTaxIds({
        productTaxIds: [],
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
      }),
    ).toEqual([]);
  });

  test('the fiscal position maps the supplier taxes', () => {
    expect(
      computePurchaseLineTaxIds({
        productTaxIds: [1],
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
      }),
    ).toEqual([3]);
  });

  test('a tax restricted to another fiscal position is dropped', () => {
    expect(
      computePurchaseLineTaxIds({
        productTaxIds: [1, 2],
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
        taxes: [{ id: 2, fiscalPositionIds: [2] }],
      }),
    ).toEqual([3]);
  });

  test('a tax with no restriction keeps itself', () => {
    expect(
      computePurchaseLineTaxIds({
        productTaxIds: [2],
        fiscalPosition: { id: 1, taxMap: new Map() },
        taxes: [{ id: 2, fiscalPositionIds: [] }],
      }),
    ).toEqual([2]);
  });
});
