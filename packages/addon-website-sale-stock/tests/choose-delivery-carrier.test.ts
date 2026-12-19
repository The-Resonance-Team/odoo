// Odoo 20 source:
// odoo-old/addons/website_sale_stock/wizard/choose_delivery_carrier.py:21-32.
import { describe, expect, test } from 'bun:test';

import { planDeliveryWizardConfirm } from '../index';

const input = {
  isPickupRequired: true,
  shippingPickupDeliveryMethodId: 4n,
  carrierId: 4n,
  partnerShippingId: 9n,
};

describe('planDeliveryWizardConfirm (button_confirm, wizard:21-32)', () => {
  test('a pickup method needs a pickup point of the same method', () => {
    expect(planDeliveryWizardConfirm({ ...input, shippingPickupDeliveryMethodId: null })).toEqual({
      error: 'pickup-point-required',
      orderShippingPartnerId: null,
    });
    expect(planDeliveryWizardConfirm({ ...input, shippingPickupDeliveryMethodId: 5n })).toEqual({
      error: 'pickup-point-required',
      orderShippingPartnerId: null,
    });
  });

  test('the selected pickup point becomes the order shipping partner', () => {
    expect(planDeliveryWizardConfirm(input)).toEqual({
      error: null,
      orderShippingPartnerId: 9n,
    });
  });

  test('another delivery method leaves the order shipping partner', () => {
    expect(planDeliveryWizardConfirm({ ...input, isPickupRequired: false })).toEqual({
      error: null,
      orderShippingPartnerId: null,
    });
  });
});
