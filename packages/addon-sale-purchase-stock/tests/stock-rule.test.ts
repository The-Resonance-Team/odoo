// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/stock_rule.py
// (:9-14) and purchase_stock/models/stock_rule.py _post_vendor_notification
// (:172-181).
import { describe, expect, test } from 'bun:test';

import { planVendorNotification } from '../index';

describe('planVendorNotification (_notify_responsible, stock_rule.py:9-14)', () => {
  test('no reference sale order posts nothing', () => {
    expect(
      planVendorNotification({
        referenceSaleOrderIds: [],
        saleOrderUserPartnerIds: [3n],
        productResponsiblePartnerId: 2n,
      }),
    ).toBeNull();
  });

  test('the product responsible and the sale order users are notified on the origin orders', () => {
    expect(
      planVendorNotification({
        referenceSaleOrderIds: [1n],
        saleOrderUserPartnerIds: [3n],
        productResponsiblePartnerId: 2n,
      }),
    ).toEqual({ recordsToNotify: [1n], partnerIdsToNotify: [2n, 3n] });
  });

  test('the responsible partner comes first and duplicates are dropped', () => {
    expect(
      planVendorNotification({
        referenceSaleOrderIds: [1n, 1n, 2n],
        saleOrderUserPartnerIds: [2n, 3n, 3n],
        productResponsiblePartnerId: 2n,
      }),
    ).toEqual({ recordsToNotify: [1n, 2n], partnerIdsToNotify: [2n, 3n] });
  });

  test('without a product responsible only the sale order users are notified', () => {
    expect(
      planVendorNotification({
        referenceSaleOrderIds: [1n],
        saleOrderUserPartnerIds: [null, 3n],
        productResponsiblePartnerId: null,
      }),
    ).toEqual({ recordsToNotify: [1n], partnerIdsToNotify: [3n] });
  });
});
