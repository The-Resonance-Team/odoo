// Odoo 20 sources:
//   odoo-old/addons/delivery/models/sale_order_line.py
//   odoo-old/addons/delivery/tests/test_delivery_cost.py
import { describe, expect, test } from 'bun:test';

import {
  canBeInvoicedAlone,
  checkLineUnlink,
  computeAccrualDomain,
  computePricelistItemId,
  computeSaleLineProductQty,
  getInvalidDeliveryWeightLines,
  isDeliveryLine,
  planDeliveryLineUnlink,
} from '../index';

const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };

describe('sale.order.line delivery extensions (sale_order_line.py)', () => {
  test('_compute_product_qty: missing values give zero, else the UoM conversion', () => {
    const base = {
      hasProduct: true,
      lineUnit: unit,
      productUomQty: 1,
      productUnit: unit,
      digits: 2,
    };
    expect(computeSaleLineProductQty({ ...base, hasProduct: false })).toBe(0);
    expect(computeSaleLineProductQty({ ...base, lineUnit: null })).toBe(0);
    expect(computeSaleLineProductQty({ ...base, productUomQty: 0 })).toBe(0);
    expect(computeSaleLineProductQty({ ...base, lineUnit: dozen })).toBe(12);
  });

  test('_can_be_invoiced_alone excludes delivery lines', () => {
    expect(canBeInvoicedAlone(true, false)).toBe(true);
    expect(canBeInvoicedAlone(true, true)).toBe(false);
  });

  test('_get_accrual_domain appends is_delivery = False', () => {
    expect(computeAccrualDomain([['state', '=', 'sale']])).toEqual([
      ['state', '=', 'sale'],
      ['is_delivery', '=', false],
    ]);
  });

  test('_get_invalid_delivery_weight_lines (test_get_invalid_delivery_weight_lines)', () => {
    const lines = [
      { id: 1n, productQty: 1, productType: 'consu', productWeight: 0 },
      { id: 2n, productQty: 1, productType: 'consu', productWeight: 2 },
      { id: 3n, productQty: 0, productType: 'consu', productWeight: 0 },
      { id: 4n, productQty: 1, productType: 'combo', productWeight: 0 },
      { id: 5n, productQty: 1, productType: 'service', productWeight: 0 },
    ];
    expect(getInvalidDeliveryWeightLines(lines).map((l) => l.id)).toEqual([1n]);
  });

  test('_check_line_unlink keeps delivery lines deletable', () => {
    expect(checkLineUnlink([{ id: 1n }, { id: 2n, isDelivery: true }]).map((l) => l.id)).toEqual([
      1n,
    ]);
  });

  test('_compute_pricelist_item_id zeroes delivery lines', () => {
    expect(computePricelistItemId(true, 7n)).toBeNull();
    expect(computePricelistItemId(false, 7n)).toBe(7n);
    expect(isDeliveryLine(true)).toBe(true);
  });

  test("unlink clears the carrier of delivery lines' orders", () => {
    expect(
      planDeliveryLineUnlink([
        { isDelivery: true, orderId: 1n, orderCarrierId: 2n },
        { isDelivery: true, orderId: 1n, orderCarrierId: 2n },
        { isDelivery: false, orderId: 3n, orderCarrierId: 4n },
        { isDelivery: true, orderId: 5n, orderCarrierId: null },
      ]),
    ).toEqual([1n]);
  });
});
