// Odoo 20 source: odoo-old/addons/sale_purchase/models/sale_order.py.
import { describe, expect, test } from 'bun:test';

import {
  computePurchaseActivityUserId,
  computePurchaseOrderCount,
  groupSaleLinesByPurchaseOrder,
  matchesCancelActivityPurchaseLine,
  planPurchaseOrdersAction,
  type PurchaseLineActivityFields,
} from '../index';

describe('computePurchaseOrderCount (_compute_purchase_order_count, :463-466)', () => {
  test('distinct purchase orders are counted once', () => {
    expect(computePurchaseOrderCount({ purchaseOrderIdsByLine: [1n, 1n, 2n, null] })).toBe(2);
  });

  test('no purchase order gives zero', () => {
    expect(computePurchaseOrderCount({ purchaseOrderIdsByLine: [] })).toBe(0);
  });
});

describe('planPurchaseOrdersAction (action_view_purchase_orders, :482-500)', () => {
  test('one purchase order opens its form', () => {
    expect(planPurchaseOrdersAction({ purchaseOrderIds: [5n], saleName: 'S00001' })).toEqual({
      resModel: 'purchase.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resId: 5n,
    });
  });

  test('several purchase orders open a filtered list', () => {
    expect(planPurchaseOrdersAction({ purchaseOrderIds: [5n, 6n], saleName: 'S00001' })).toEqual({
      resModel: 'purchase.order',
      type: 'ir.actions.act_window',
      viewMode: 'list,form',
      name: 'Purchase Order generated from S00001',
      domain: [['id', 'in', [5n, 6n]]],
    });
  });
});

describe('matchesCancelActivityPurchaseLine (_activity_cancel_on_purchase domain, :505-527)', () => {
  const line: PurchaseLineActivityFields = {
    purchaseOrderId: 1n,
    saleLineId: 10n,
    state: 'purchase',
    serviceTracking: 'subcontract',
    companyId: 2n,
  };
  const filter = { saleLineIds: [10n], companyIds: [2n] };

  test('a non-cancelled subcontracting line of the sale company matches', () => {
    expect(matchesCancelActivityPurchaseLine(line, filter)).toBe(true);
  });

  test('a cancelled line does not match', () => {
    expect(matchesCancelActivityPurchaseLine({ ...line, state: 'cancel' }, filter)).toBe(false);
  });

  test('another service tracking or company does not match', () => {
    expect(matchesCancelActivityPurchaseLine({ ...line, serviceTracking: 'no' }, filter)).toBe(
      false,
    );
    expect(matchesCancelActivityPurchaseLine({ ...line, companyId: 3n }, filter)).toBe(false);
  });

  test('a purchase line without a sale line does not match', () => {
    expect(matchesCancelActivityPurchaseLine({ ...line, saleLineId: null }, filter)).toBe(false);
  });

  test('the matching lines group per purchase order with distinct sale lines', () => {
    expect(
      groupSaleLinesByPurchaseOrder([
        line,
        { ...line, saleLineId: 11n },
        { ...line, purchaseOrderId: 2n, saleLineId: 11n },
      ]),
    ).toEqual([
      { purchaseOrderId: 1n, saleLineIds: [10n, 11n] },
      { purchaseOrderId: 2n, saleLineIds: [11n] },
    ]);
  });

  test('the activity user is the purchase responsible, or the current user', () => {
    expect(computePurchaseActivityUserId(7n, 1n)).toBe(7n);
    expect(computePurchaseActivityUserId(null, 1n)).toBe(1n);
  });
});
