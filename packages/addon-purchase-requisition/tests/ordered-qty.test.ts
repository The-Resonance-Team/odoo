// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase_requisition.py:232-250,
// after tests/test_purchase_requisition.py:252-269 (test_purchase_requisition_with_same_product).
import { describe, expect, test } from 'bun:test';

import { computeRequisitionOrderedQuantities } from '../index';

import type { RequisitionOrderedPurchaseLine, RequisitionOrderedPurchaseOrder } from '../index';

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };

const line = (overrides = {}) => ({
  id: 1,
  requisitionId: 10,
  productId: 100,
  uom: unit,
  displayType: null,
  ...overrides,
});

const order = (
  id: number,
  requisitionId: number,
  state: string,
  lines: readonly RequisitionOrderedPurchaseLine[],
): RequisitionOrderedPurchaseOrder => ({ id, requisitionId, state, lines });

describe('computeRequisitionOrderedQuantities (_compute_ordered_qty)', () => {
  test('the same product on two lines of one agreement counts once', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line({ id: 1 }), line({ id: 2 })],
        purchaseOrders: [order(1, 10, 'purchase', [{ productId: 100, uom: unit, productQty: 10 }])],
        productUnitDigits: 2,
      }),
    ).toEqual([
      { id: 1, qtyOrdered: 10 },
      { id: 2, qtyOrdered: 0 },
    ]);
  });

  test('the same product on two agreements counts for each', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line({ id: 1, requisitionId: 10 }), line({ id: 2, requisitionId: 11 })],
        purchaseOrders: [
          order(1, 10, 'purchase', [{ productId: 100, uom: unit, productQty: 10 }]),
          order(2, 11, 'purchase', [{ productId: 100, uom: unit, productQty: 4 }]),
        ],
        productUnitDigits: 2,
      }),
    ).toEqual([
      { id: 1, qtyOrdered: 10 },
      { id: 2, qtyOrdered: 4 },
    ]);
  });

  test('a purchase line in another unit is converted to the agreement unit', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line({ uom: unit })],
        purchaseOrders: [order(1, 10, 'purchase', [{ productId: 100, uom: dozen, productQty: 2 }])],
        productUnitDigits: 2,
      }),
    ).toEqual([{ id: 1, qtyOrdered: 24 }]);
  });

  test('the conversion rounds at the Product Unit precision', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line({ uom: dozen })],
        purchaseOrders: [order(1, 10, 'purchase', [{ productId: 100, uom: unit, productQty: 1 }])],
        productUnitDigits: 2,
      }),
    ).toEqual([{ id: 1, qtyOrdered: 0.09 }]);
  });

  test('only confirmed purchase orders count', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line()],
        purchaseOrders: [
          order(1, 10, 'draft', [{ productId: 100, uom: unit, productQty: 10 }]),
          order(2, 10, 'sent', [{ productId: 100, uom: unit, productQty: 10 }]),
          order(3, 10, 'purchase', [{ productId: 100, uom: unit, productQty: 3 }]),
        ],
        productUnitDigits: 2,
      }),
    ).toEqual([{ id: 1, qtyOrdered: 3 }]);
  });

  test('a display line is zero and does not claim its product', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line({ id: 1, displayType: 'line_note' }), line({ id: 2 })],
        purchaseOrders: [order(1, 10, 'purchase', [{ productId: 100, uom: unit, productQty: 5 }])],
        productUnitDigits: 2,
      }),
    ).toEqual([
      { id: 1, qtyOrdered: 0 },
      { id: 2, qtyOrdered: 5 },
    ]);
  });

  test('another product does not count', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line()],
        purchaseOrders: [order(1, 10, 'purchase', [{ productId: 200, uom: unit, productQty: 5 }])],
        productUnitDigits: 2,
      }),
    ).toEqual([{ id: 1, qtyOrdered: 0 }]);
  });

  test('no purchase order gives zero', () => {
    expect(
      computeRequisitionOrderedQuantities({
        lines: [line()],
        purchaseOrders: [],
        productUnitDigits: 2,
      }),
    ).toEqual([{ id: 1, qtyOrdered: 0 }]);
  });
});
