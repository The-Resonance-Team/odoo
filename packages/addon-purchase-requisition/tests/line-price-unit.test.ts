// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase_requisition.py:257-268,
// after tests/test_purchase_requisition.py:162-196 (test_09_purchase_template) and :222-250
// (test_purchase_template_vendor_pricelist_uom).
import { describe, expect, test } from 'bun:test';

import { computeRequisitionLinePriceUnit } from '../index';

import type { RequisitionLinePriceUnitInput } from '../index';

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };

const input = (
  overrides: Partial<RequisitionLinePriceUnitInput> = {},
): RequisitionLinePriceUnitInput => ({
  requisitionState: 'draft',
  requisitionType: 'purchase_template',
  vendorId: 9,
  productId: 100,
  lineUom: unit,
  seller: null,
  standardPrice: 78,
  ...overrides,
});

describe('computeRequisitionLinePriceUnit (_compute_price_unit)', () => {
  test('the seller price is converted from its unit to the line unit', () => {
    // 120 per dozen is 10 per unit (test_purchase_template_vendor_pricelist_uom).
    expect(computeRequisitionLinePriceUnit(input({ seller: { price: 120, uom: dozen } }))).toBe(10);
  });

  test('a seller in the line unit keeps its price', () => {
    expect(computeRequisitionLinePriceUnit(input({ seller: { price: 15, uom: unit } }))).toBe(15);
  });

  test('no seller falls back to the product standard price', () => {
    expect(computeRequisitionLinePriceUnit(input({ seller: null }))).toBe(78);
  });

  test('a non-draft agreement is unchanged', () => {
    expect(
      computeRequisitionLinePriceUnit(
        input({ requisitionState: 'confirmed', seller: { price: 1, uom: unit } }),
      ),
    ).toBeNull();
  });

  test('a blanket order is unchanged', () => {
    expect(
      computeRequisitionLinePriceUnit(
        input({ requisitionType: 'blanket_order', seller: { price: 1, uom: unit } }),
      ),
    ).toBeNull();
  });

  test('no vendor or no product is unchanged', () => {
    expect(computeRequisitionLinePriceUnit(input({ vendorId: null }))).toBeNull();
    expect(computeRequisitionLinePriceUnit(input({ productId: null }))).toBeNull();
  });
});
