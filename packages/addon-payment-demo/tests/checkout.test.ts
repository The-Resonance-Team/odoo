import { describe, expect, test } from 'bun:test';

import {
  DEMO_BILLING_ADDRESS,
  DEMO_PHONE,
  NO_DELIVERY_METHOD_ERROR,
  VALIDATION_ERROR_TITLE,
  buildExpressDeliveryAddress,
  firstDeliveryMethodId,
  prepareInlineFormFlow,
  runsDemoDirectFlow,
  shouldProcessExpressPayment,
} from '@odoo/addon-payment-demo';

describe('payment_form.js', () => {
  test('_prepareInlineForm delegates, no-ops or forces direct (payment_form.js:22-30)', () => {
    expect(prepareInlineFormFlow('stripe', 'direct')).toBe('delegate');
    expect(prepareInlineFormFlow('demo', 'token')).toBe('token');
    expect(prepareInlineFormFlow('demo', 'direct')).toBe('direct');
    expect(prepareInlineFormFlow('demo', 'redirect')).toBe('direct');
  });

  test('_processDirectFlow only hands Demo to the mixin (:45-51)', () => {
    expect(runsDemoDirectFlow('demo')).toBe(true);
    expect(runsDemoDirectFlow('stripe')).toBe(false);
  });
});

describe('express_checkout.js', () => {
  const shipping = {
    name: 'Jane Doe',
    email: 'jane@example.com',
    street: 'Main Street 1',
    street2: 'Apt 2',
    zip: '1000',
    city: 'Brussels',
    country: 'BE',
  };

  test('the shipping address is the modal values plus the fixed phone (:35-44)', () => {
    expect(buildExpressDeliveryAddress(shipping)).toEqual({ ...shipping, phone: DEMO_PHONE });
    expect(DEMO_PHONE).toBe('0123456789');
  });

  test('the billing address is hard-coded (:66-75)', () => {
    expect(DEMO_BILLING_ADDRESS).toEqual({
      name: 'Demo User',
      email: 'demo@test.com',
      phone: '0123456789',
      street: 'Rue des Bourlottes 9',
      street2: '23',
      country: 'BE',
      city: 'Ramillies',
      zip: '1367',
    });
  });

  test('the first delivery method is parsed, or null when empty (:50-58)', () => {
    expect(firstDeliveryMethodId([{ id: '12' }, { id: '13' }])).toBe(12);
    expect(firstDeliveryMethodId([{ id: 12 }])).toBe(12);
    expect(firstDeliveryMethodId([])).toBeNull();
  });

  test('the no-delivery dialog texts (:54-55)', () => {
    expect(VALIDATION_ERROR_TITLE).toBe('Validation Error');
    expect(NO_DELIVERY_METHOD_ERROR).toBe('No delivery method is available.');
  });

  test('an errored express transaction is not processed (:78-80)', () => {
    expect(shouldProcessExpressPayment({ state: 'error' })).toBe(false);
    expect(shouldProcessExpressPayment({ state: 'done' })).toBe(true);
    expect(shouldProcessExpressPayment({})).toBe(true);
  });
});
