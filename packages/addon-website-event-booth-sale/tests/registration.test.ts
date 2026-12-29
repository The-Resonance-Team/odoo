import { describe, expect, test } from 'bun:test';

import {
  hasPaymentStep,
  hasPaymentStepForCategories,
  planBoothRegistrationConfirm,
} from '../registration';

// Odoo 20 source:
// odoo-old/addons/website_event_booth_sale/controllers/event_booth.py (pinned
// 67611077d3ee)
//   event_booth_registration_confirm   :16-44
//   _prepare_booth_contact_form_values :46-50
//   _prepare_booth_main_values         :52-56
// Odoo tests: tests/test_event_booth_sale.py drives the checkout tour, which
// asserts the cart totals (220.00 for two 100 booths plus 10% tax), not these
// branches.

describe('planBoothRegistrationConfirm (controllers/event_booth.py:16-44)', () => {
  test('a validation error wins over the cart total', () => {
    expect(
      planBoothRegistrationConfirm({
        errorCode: 'boothError',
        anonymousCart: true,
        amountTotal: 220,
      }),
    ).toEqual({ kind: 'error', error: 'boothError' });
  });

  test('no error code is not an error', () => {
    expect(
      planBoothRegistrationConfirm({ errorCode: false, anonymousCart: false, amountTotal: 0 }),
    ).toEqual({ kind: 'confirmed', updateAddress: false });
    expect(
      planBoothRegistrationConfirm({ errorCode: null, anonymousCart: false, amountTotal: 0 }),
    ).toEqual({ kind: 'confirmed', updateAddress: false });
  });

  test('a non-zero total sends an anonymous cart to the checkout', () => {
    expect(planBoothRegistrationConfirm({ anonymousCart: true, amountTotal: 220 })).toEqual({
      kind: 'checkout',
      updateAddress: true,
      url: '/shop/cart',
    });
  });

  test('a non-zero total sends a named cart to the checkout', () => {
    expect(planBoothRegistrationConfirm({ anonymousCart: false, amountTotal: 99 })).toEqual({
      kind: 'checkout',
      updateAddress: false,
      url: '/shop/cart',
    });
  });

  test('a zero total confirms the order at once', () => {
    expect(planBoothRegistrationConfirm({ anonymousCart: true, amountTotal: 0 })).toEqual({
      kind: 'confirmed',
      updateAddress: true,
    });
  });

  test('a negative total is truthy, like Python', () => {
    expect(planBoothRegistrationConfirm({ anonymousCart: false, amountTotal: -1 })).toEqual({
      kind: 'checkout',
      updateAddress: false,
      url: '/shop/cart',
    });
  });
});

describe('hasPaymentStep (controllers/event_booth.py:46-50)', () => {
  test('the booth category price needs a payment step', () => {
    expect(hasPaymentStep(0, 100)).toBe(true);
  });

  test('the cart total needs a payment step', () => {
    expect(hasPaymentStep(50, 0)).toBe(true);
  });

  test('neither is no payment step', () => {
    expect(hasPaymentStep(0, 0)).toBe(false);
    expect(hasPaymentStep(0, undefined)).toBe(false);
  });

  test('a cart total alone is enough', () => {
    expect(hasPaymentStep(50, undefined)).toBe(true);
  });
});

describe('hasPaymentStepForCategories (controllers/event_booth.py:52-56)', () => {
  test('one priced category needs a payment step', () => {
    expect(hasPaymentStepForCategories(0, [0, 99])).toBe(true);
  });

  test('all free categories need none', () => {
    expect(hasPaymentStepForCategories(0, [0, 0])).toBe(false);
  });

  test('an empty category list falls back on the cart total', () => {
    expect(hasPaymentStepForCategories(0, [])).toBe(false);
    expect(hasPaymentStepForCategories(10, [])).toBe(true);
  });
});
