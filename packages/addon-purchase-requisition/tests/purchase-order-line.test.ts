// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase.py:103-130.
import { describe, expect, test } from 'bun:test';

import {
  computeRequisitionPurchaseLineName,
  computeRequisitionPurchaseLinePriceUnit,
  selectRequisitionLineForPurchaseLine,
} from '../index';

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };
const pair = { id: 3n, factor: 2 };

const requisitionLines = [
  { id: 1, productId: 100, uom: unit, priceUnit: 10 },
  { id: 2, productId: 100, uom: dozen, priceUnit: 120 },
];

const select = (overrides = {}) =>
  selectRequisitionLineForPurchaseLine({
    displayType: null,
    productId: 100,
    uom: unit,
    requisitionLines,
    ...overrides,
  });

describe('selectRequisitionLineForPurchaseLine (the agreement line match)', () => {
  test('an exact unit match wins', () => {
    expect(select({ uom: dozen })?.id).toBe(2);
  });

  test('without an exact unit match the last product match is kept', () => {
    expect(select({ uom: pair })?.id).toBe(2);
  });

  test('a display line has no agreement line', () => {
    expect(select({ displayType: 'line_section' })).toBeNull();
  });

  test('a product absent from the agreement has no agreement line', () => {
    expect(select({ productId: 200 })).toBeNull();
    expect(select({ productId: null })).toBeNull();
  });
});

describe('the agreement line price and description', () => {
  test('the price is converted from the agreement unit to the purchase unit', () => {
    expect(computeRequisitionPurchaseLinePriceUnit(120, dozen, unit)).toBe(10);
    expect(computeRequisitionPurchaseLinePriceUnit(10, unit, dozen)).toBe(120);
  });

  test('the variant description is appended to the name', () => {
    expect(computeRequisitionPurchaseLineName('Desk', 'Black')).toBe('Desk\nBlack');
    expect(computeRequisitionPurchaseLineName('Desk', null)).toBe('Desk');
  });
});
