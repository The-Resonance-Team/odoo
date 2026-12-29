// Odoo 20 source: odoo-old/addons/sale_purchase_stock/views/.
import { describe, expect, test } from 'bun:test';

import { computeDestAddressReadonly, computeReturnActionVisible } from '../index';

describe('computeDestAddressReadonly (purchase_order_views.xml:9-12)', () => {
  test('a locked order is readonly', () => {
    expect(computeDestAddressReadonly(true, false)).toBe(true);
  });

  test('an order linked to a sale order is readonly', () => {
    expect(computeDestAddressReadonly(false, true)).toBe(true);
  });

  test('an unlocked order without sale order is editable', () => {
    expect(computeDestAddressReadonly(false, false)).toBe(false);
  });
});

describe('computeReturnActionVisible (stock_picking_views.xml:8-10)', () => {
  const base = { showReturn: true, state: 'assigned', purchaseId: null, saleId: null };

  test('the button is hidden when it may not be shown', () => {
    expect(computeReturnActionVisible({ ...base, showReturn: false, state: 'done' })).toBe(false);
  });

  test('a done picking shows the button', () => {
    expect(computeReturnActionVisible({ ...base, state: 'done' })).toBe(true);
  });

  test('a purchase or sale link shows the button before completion', () => {
    expect(computeReturnActionVisible({ ...base, purchaseId: 4n })).toBe(true);
    expect(computeReturnActionVisible({ ...base, saleId: 5n })).toBe(true);
  });

  test('an open picking without purchase or sale hides the button', () => {
    expect(computeReturnActionVisible(base)).toBe(false);
  });
});
