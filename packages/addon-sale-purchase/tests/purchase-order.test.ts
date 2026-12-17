// Odoo 20 source: odoo-old/addons/sale_purchase/models/purchase_order.py.
import { describe, expect, test } from 'bun:test';

import {
  computeDestAddressId,
  computeSaleActivityUserId,
  computeSaleOrderCount,
  groupPurchaseLinesBySaleOrder,
  planSaleOrdersAction,
  shouldSetDestAddress,
} from '../index';

describe('computeSaleOrderCount (_compute_sale_order_count, :76-80)', () => {
  test('distinct sale orders are counted once', () => {
    expect(computeSaleOrderCount([1n, 1n, 2n, null])).toEqual({
      saleOrderCount: 2,
      hasSaleOrder: true,
    });
  });

  test('no linked sale order gives zero', () => {
    expect(computeSaleOrderCount([null, null])).toEqual({ saleOrderCount: 0, hasSaleOrder: false });
  });
});

describe('shouldSetDestAddress and computeDestAddressId (_should_set_dest_address :141-143, _compute_dest_address_id :82-90)', () => {
  test('without a destination address nothing is set', () => {
    expect(shouldSetDestAddress(null)).toBe(false);
    expect(
      computeDestAddressId({ destAddressId: null, saleOrdersPartnerShippingIds: [3n] }),
    ).toBeNull();
  });

  test('a single shared shipping partner becomes the destination', () => {
    expect(shouldSetDestAddress(9n)).toBe(true);
    expect(
      computeDestAddressId({ destAddressId: 9n, saleOrdersPartnerShippingIds: [3n, 3n] }),
    ).toBe(3n);
  });

  test('several shipping partners keep the current destination', () => {
    expect(
      computeDestAddressId({ destAddressId: 9n, saleOrdersPartnerShippingIds: [3n, 4n] }),
    ).toBe(9n);
  });

  test('no shipping partner keeps the current destination', () => {
    expect(
      computeDestAddressId({ destAddressId: 9n, saleOrdersPartnerShippingIds: [null, null] }),
    ).toBe(9n);
  });
});

describe('planSaleOrdersAction (action_view_sale_orders, :92-110)', () => {
  test('one sale order opens its form', () => {
    expect(planSaleOrdersAction({ saleOrderIds: [5n], purchaseName: 'P00001' })).toEqual({
      resModel: 'sale.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resId: 5n,
    });
  });

  test('several sale orders open a filtered list', () => {
    expect(planSaleOrdersAction({ saleOrderIds: [5n, 6n], purchaseName: 'P00001' })).toEqual({
      resModel: 'sale.order',
      type: 'ir.actions.act_window',
      viewMode: 'list,form',
      name: 'Sources Sale Orders P00001',
      domain: [['id', 'in', [5n, 6n]]],
    });
  });
});

describe('groupPurchaseLinesBySaleOrder (_activity_cancel_on_sale, :120-139)', () => {
  test('purchase lines are grouped per sale order, distinct and ordered', () => {
    expect(
      groupPurchaseLinesBySaleOrder([
        { purchaseLineId: 1n, saleOrderId: 10n },
        { purchaseLineId: 2n, saleOrderId: 10n },
        { purchaseLineId: 2n, saleOrderId: 10n },
        { purchaseLineId: 3n, saleOrderId: 11n },
      ]),
    ).toEqual([
      { saleOrderId: 10n, purchaseLineIds: [1n, 2n] },
      { saleOrderId: 11n, purchaseLineIds: [3n] },
    ]);
  });

  test('the activity user is the sale responsible, or the current user', () => {
    expect(computeSaleActivityUserId(7n, 1n)).toBe(7n);
    expect(computeSaleActivityUserId(null, 1n)).toBe(1n);
  });
});
