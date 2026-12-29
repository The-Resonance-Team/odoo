import { describe, expect, test } from 'bun:test';

import { calculateSubcontractedPoPrice, computeSubcontractedSellerResupplyCost } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/report/mrp_report_mo_overview.py:16-33.
// Odoo case: test_mrp_report_mo_overview.py:70-116
// (test_subcontracted_product_mo_cost: mo_cost 280 at 100, then 180 at 50).

const unit = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen = { id: 2n, factor: 12, relativeFactor: 12 };

describe('calculateSubcontractedPoPrice (:16-24)', () => {
  test('adds BoM component cost per unit to the PO price', () => {
    // Components 15 + 25 = 40; 2 units of 100 + 40 = 280; at 50 + 40 = 180.
    expect(
      calculateSubcontractedPoPrice({
        superPrice: 200,
        hasSubcontractedBom: true,
        bomComponentsPrice: 40,
        quantity: 2,
      }),
    ).toBe(280);
    expect(
      calculateSubcontractedPoPrice({
        superPrice: 100,
        hasSubcontractedBom: true,
        bomComponentsPrice: 40,
        quantity: 2,
      }),
    ).toBe(180);
  });

  test('keeps super price when no subcontract BoM is found', () => {
    expect(
      calculateSubcontractedPoPrice({
        superPrice: 200,
        hasSubcontractedBom: false,
        bomComponentsPrice: 40,
        quantity: 2,
      }),
    ).toBe(200);
  });
});

describe('computeSubcontractedSellerResupplyCost (:26-33)', () => {
  test('adds component cost for the quantity converted into the seller UoM', () => {
    expect(
      computeSubcontractedSellerResupplyCost({
        superCost: 100,
        hasSubcontractedBom: true,
        bomComponentsPrice: 40,
        quantity: 2,
        productUom: dozen,
        sellerUom: unit,
        uomDigits: 2,
      }),
    ).toBe(100 + 40 * 24);
  });

  test('keeps super cost without a subcontract BoM', () => {
    expect(
      computeSubcontractedSellerResupplyCost({
        superCost: 100,
        hasSubcontractedBom: false,
        bomComponentsPrice: 40,
        quantity: 2,
        productUom: dozen,
        sellerUom: unit,
        uomDigits: 2,
      }),
    ).toBe(100);
  });
});
