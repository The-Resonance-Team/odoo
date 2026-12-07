// Odoo 20 source: odoo-old/addons/sale/models/sale_order_line.py:716-752
// (_compute_tax_ids).
import { describe, expect, test } from 'bun:test';

import { computeSaleLineTaxIds } from '../index';

describe('computeSaleLineTaxIds (_compute_tax_ids, sale_order_line.py:717-752)', () => {
  test('a combo product line gets no taxes', () => {
    expect(
      computeSaleLineTaxIds({
        productType: 'combo',
        productId: 7,
        productTaxIds: [1],
      }),
    ).toEqual([]);
  });

  test('product taxes stay unchanged without a fiscal position', () => {
    expect(
      computeSaleLineTaxIds({
        productId: 7,
        productTaxIds: [1, 2],
        fiscalPosition: null,
      }),
    ).toEqual([1, 2]);
  });

  test('a productless non-display line gets the company sale tax', () => {
    expect(
      computeSaleLineTaxIds({
        productId: null,
        productTaxIds: [],
        companySaleTaxId: 9,
      }),
    ).toEqual([9]);
  });

  test('a display line gets no default tax', () => {
    expect(
      computeSaleLineTaxIds({
        productId: null,
        displayType: 'line_note',
        productTaxIds: [],
        companySaleTaxId: 9,
      }),
    ).toEqual([]);
  });

  test('a product with no taxes gets none, even with a company sale tax', () => {
    expect(
      computeSaleLineTaxIds({
        productId: 7,
        productTaxIds: [],
        companySaleTaxId: 9,
      }),
    ).toEqual([]);
  });

  test('the fiscal position maps the product taxes', () => {
    expect(
      computeSaleLineTaxIds({
        productId: 7,
        productTaxIds: [1],
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
      }),
    ).toEqual([3]);
  });

  test('a tax restricted to another fiscal position is dropped', () => {
    expect(
      computeSaleLineTaxIds({
        productId: 7,
        productTaxIds: [1, 2],
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
        taxes: [{ id: 2, fiscalPositionIds: [2] }],
      }),
    ).toEqual([3]);
  });

  test('a tax with no restriction keeps itself', () => {
    expect(
      computeSaleLineTaxIds({
        productId: 7,
        productTaxIds: [2],
        fiscalPosition: { id: 1, taxMap: new Map() },
        taxes: [{ id: 2, fiscalPositionIds: [] }],
      }),
    ).toEqual([2]);
  });
});
