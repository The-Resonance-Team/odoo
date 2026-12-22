import { describe, expect, test } from 'bun:test';

import {
  purchaseAddressBlockPlan,
  SHIPPING_ADDRESS_CONTACT_FIELDS,
  type PurchaseAddressBlockInput,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_purchase/report/din5008_purchase_order_templates.xml:39-50.

const order = (overrides: Partial<PurchaseAddressBlockInput> = {}): PurchaseAddressBlockInput => ({
  model: 'purchase.order',
  ...overrides,
});

describe('purchaseAddressBlockPlan', () => {
  test('the destination address wins (din5008_purchase_order_templates.xml:41-44)', () => {
    expect(
      purchaseAddressBlockPlan(
        order({ hasDestinationAddress: true, hasPickingTypeField: true, hasWarehouse: true }),
      ),
    ).toEqual({ showRow: true, showShippingAddress: true, shippingAddressSource: 'destination' });
  });

  test('the warehouse partner is the fallback (:45-48)', () => {
    expect(
      purchaseAddressBlockPlan(
        order({ hasDestinationAddress: false, hasPickingTypeField: true, hasWarehouse: true }),
      ),
    ).toEqual({ showRow: true, showShippingAddress: true, shippingAddressSource: 'warehouse' });
  });

  test('without the picking_type_id field the warehouse branch is skipped (:45)', () => {
    expect(
      purchaseAddressBlockPlan(
        order({ hasDestinationAddress: false, hasPickingTypeField: false, hasWarehouse: true }),
      ),
    ).toEqual({ showRow: true, showShippingAddress: false, shippingAddressSource: null });
  });

  test('without a warehouse the warehouse branch is skipped (:45)', () => {
    expect(
      purchaseAddressBlockPlan(
        order({ hasDestinationAddress: false, hasPickingTypeField: true, hasWarehouse: false }),
      ),
    ).toEqual({ showRow: true, showShippingAddress: false, shippingAddressSource: null });
  });

  test('the outer row still renders with no address cell (:40)', () => {
    expect(purchaseAddressBlockPlan(order())).toEqual({
      showRow: true,
      showShippingAddress: false,
      shippingAddressSource: null,
    });
  });

  test('another model or no record renders no row (:40)', () => {
    expect(
      purchaseAddressBlockPlan({
        model: 'purchase.order.line',
        hasDestinationAddress: true,
      }),
    ).toEqual({ showRow: false, showShippingAddress: false, shippingAddressSource: null });
    expect(purchaseAddressBlockPlan(null)).toEqual({
      showRow: false,
      showShippingAddress: false,
      shippingAddressSource: null,
    });
  });

  test('the contact widget asks for address, name and phone (:43,47)', () => {
    expect(SHIPPING_ADDRESS_CONTACT_FIELDS).toEqual(['address', 'name', 'phone']);
  });
});
