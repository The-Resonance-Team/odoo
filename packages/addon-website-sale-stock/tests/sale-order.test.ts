// Odoo 20 source: odoo-old/addons/website_sale_stock/models/sale_order.py:26-51.
import { describe, expect, test } from 'bun:test';

import {
  buildDeliveryWizardContext,
  shouldResetShippingPartner,
  shouldRestoreCustomerAddress,
} from '../index';

describe('shouldResetShippingPartner (write, sale_order.py:26-34)', () => {
  const change = (carrierId: bigint | null) => ({
    carrierChanged: true,
    keepPickupLocation: false,
    shippingPickupDeliveryMethodId: 4n,
    carrierId,
  });

  test('another delivery method resets the pickup shipping partner', () => {
    expect(shouldResetShippingPartner(change(5n))).toBe(true);
    // vals["carrier_id"] can be False when the carrier is cleared.
    expect(shouldResetShippingPartner(change(null))).toBe(true);
  });

  test('the same method keeps it', () => {
    expect(shouldResetShippingPartner(change(4n))).toBe(false);
  });

  test('keep_pickup_location keeps it', () => {
    expect(shouldResetShippingPartner({ ...change(5n), keepPickupLocation: true })).toBe(false);
  });

  test('no carrier change or a normal address does nothing', () => {
    expect(shouldResetShippingPartner({ ...change(5n), carrierChanged: false })).toBe(false);
    expect(
      shouldResetShippingPartner({ ...change(5n), shippingPickupDeliveryMethodId: null }),
    ).toBe(false);
  });
});

describe('shouldRestoreCustomerAddress (_set_delivery_method, sale_order.py:36-45)', () => {
  test('rating another method restores the customer address', () => {
    expect(shouldRestoreCustomerAddress({ pickupDeliveryMethodId: 4n, deliveryMethodId: 5n })).toBe(
      true,
    );
  });

  test('the same method, no method or no pickup address does nothing', () => {
    expect(shouldRestoreCustomerAddress({ pickupDeliveryMethodId: 4n, deliveryMethodId: 4n })).toBe(
      false,
    );
    expect(
      shouldRestoreCustomerAddress({ pickupDeliveryMethodId: 4n, deliveryMethodId: null }),
    ).toBe(false);
    expect(
      shouldRestoreCustomerAddress({ pickupDeliveryMethodId: null, deliveryMethodId: 5n }),
    ).toBe(false);
  });
});

describe('buildDeliveryWizardContext (action_open_delivery_wizard, sale_order.py:47-51)', () => {
  test('the shipping partner becomes a wizard default', () => {
    expect(buildDeliveryWizardContext({ default_order_id: 3n }, 9n)).toEqual({
      default_order_id: 3n,
      default_partner_shipping_id: 9n,
    });
  });

  test('an existing default is overridden', () => {
    expect(buildDeliveryWizardContext({ default_partner_shipping_id: 1n }, 9n)).toEqual({
      default_partner_shipping_id: 9n,
    });
  });
});
