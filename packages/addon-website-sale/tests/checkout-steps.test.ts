// Odoo 20 source:
// odoo-old/addons/website_sale/models/website_checkout_step.py:27-178.
import { describe, expect, test } from 'bun:test';

import {
  BILLING_ADDRESS_WARNING,
  DELIVERY_ADDRESS_WARNING,
  checkCheckoutStepCompletion,
  getNextSteps,
  getPreviousSteps,
  getStepByHref,
  validateCheckoutProgress,
} from '../index';

import type { CheckoutOrderFacts, CheckoutStep } from '../index';

function step(overrides: Partial<CheckoutStep> = {}): CheckoutStep {
  return { id: 1, stepHref: '/shop/cart', sequence: 10, websiteId: 1, ...overrides };
}

const steps: CheckoutStep[] = [
  step({ id: 1, stepHref: '/shop/cart', sequence: 10 }),
  step({ id: 2, stepHref: '/shop/address', sequence: 20 }),
  step({ id: 3, stepHref: '/shop/checkout', sequence: 30 }),
  step({ id: 4, stepHref: '/shop/payment', sequence: 40 }),
  step({ id: 5, stepHref: '/shop/extra_info', sequence: 50 }),
  step({ id: 6, stepHref: '/shop/cart', sequence: 10, websiteId: 2 }),
];

function order(overrides: Partial<CheckoutOrderFacts> = {}): CheckoutOrderFacts {
  return {
    isPublicUser: false,
    accountOnCheckout: 'optional',
    isCartReadyForCheckout: true,
    isAnonymousCart: false,
    hasDeliverableProducts: true,
    deliveryAddress: { id: 7, canBeEditedByCustomer: true, isComplete: true },
    billingAddress: { id: 8, canBeEditedByCustomer: true, isComplete: true },
    isCartReadyForPayment: true,
    isCommitmentDateValid: true,
    cartTaxesAndPricesChanged: false,
    ...overrides,
  };
}

describe('step navigation (website_checkout_step.py:27-59)', () => {
  test('a step is looked up by href on its own website', () => {
    expect(getStepByHref(steps, '/shop/address', 1)?.id).toBe(2);
    expect(getStepByHref(steps, '/shop/address', 2)).toBeUndefined();
  });

  test('the additional predicate is ANDed with the domain', () => {
    expect(getStepByHref(steps, '/shop/cart', 1, (candidate) => candidate.id === 1)?.id).toBe(1);
    expect(getStepByHref(steps, '/shop/cart', 1, () => false)).toBeUndefined();
  });

  test('next steps are greater sequences ordered ascending, limited after ordering', () => {
    expect(getNextSteps(steps[0]!, steps).map((candidate) => candidate.id)).toEqual([2, 3, 4, 5]);
    expect(getNextSteps(steps[0]!, steps, { limit: 1 }).map((candidate) => candidate.id)).toEqual([
      2,
    ]);
  });

  test('previous steps are smaller sequences ordered descending', () => {
    expect(getPreviousSteps(steps[3]!, steps).map((candidate) => candidate.id)).toEqual([3, 2, 1]);
    expect(
      getPreviousSteps(steps[3]!, steps, { limit: 2 }).map((candidate) => candidate.id),
    ).toEqual([3, 2]);
  });
});

describe('_check_shop_cart_completion (website_checkout_step.py:103-118)', () => {
  test('an empty order redirects to the shop', () => {
    expect(checkCheckoutStepCompletion('/shop/cart')).toEqual({
      redirect: '/shop',
      alerts: [],
    });
  });

  test('a public user must log in when account_on_checkout is mandatory', () => {
    expect(
      checkCheckoutStepCompletion(
        '/shop/cart',
        order({ isPublicUser: true, accountOnCheckout: 'mandatory' }),
      ),
    ).toEqual({ redirect: '/web/login?redirect=/shop/checkout', alerts: [] });
  });

  test('an optional account does not block a public user', () => {
    expect(
      checkCheckoutStepCompletion(
        '/shop/cart',
        order({ isPublicUser: true, accountOnCheckout: 'optional' }),
      ).redirect,
    ).toBeUndefined();
  });

  test('a cart that is not ready stays on the cart page', () => {
    expect(
      checkCheckoutStepCompletion('/shop/cart', order({ isCartReadyForCheckout: false })),
    ).toEqual({ redirect: '/shop/cart', alerts: [] });
  });
});

describe('_check_shop_address_completion (website_checkout_step.py:120-151)', () => {
  test('an anonymous cart has no address yet', () => {
    expect(checkCheckoutStepCompletion('/shop/address', order({ isAnonymousCart: true }))).toEqual({
      redirect: '/shop/address',
      alerts: [],
    });
  });

  test('an incomplete delivery address warns and redirects to the delivery tab', () => {
    const result = checkCheckoutStepCompletion(
      '/shop/address',
      order({ deliveryAddress: { id: 7, canBeEditedByCustomer: true, isComplete: false } }),
    );
    expect(result.redirect).toBe('/shop/address?partner_id=7&address_type=delivery');
    expect(result.alerts).toEqual([{ level: 'warning', message: DELIVERY_ADDRESS_WARNING }]);
  });

  test('a delivery address is only checked when there are deliverable products', () => {
    const result = checkCheckoutStepCompletion(
      '/shop/address',
      order({
        hasDeliverableProducts: false,
        deliveryAddress: { id: 7, canBeEditedByCustomer: true, isComplete: false },
      }),
    );
    expect(result.redirect).toBeUndefined();
  });

  test('a delivery address the customer cannot edit is not checked', () => {
    const result = checkCheckoutStepCompletion(
      '/shop/address',
      order({ deliveryAddress: { id: 7, canBeEditedByCustomer: false, isComplete: false } }),
    );
    expect(result.redirect).toBeUndefined();
  });

  test('an incomplete billing address warns and redirects to the billing tab', () => {
    const result = checkCheckoutStepCompletion(
      '/shop/address',
      order({ billingAddress: { id: 8, canBeEditedByCustomer: true, isComplete: false } }),
    );
    expect(result.redirect).toBe('/shop/address?partner_id=8&address_type=billing');
    expect(result.alerts).toEqual([{ level: 'warning', message: BILLING_ADDRESS_WARNING }]);
  });
});

describe('_check_shop_checkout_completion (website_checkout_step.py:153-162)', () => {
  test('a cart that is not ready for payment stays on checkout', () => {
    expect(
      checkCheckoutStepCompletion('/shop/checkout', order({ isCartReadyForPayment: false })),
    ).toEqual({ redirect: '/shop/checkout', alerts: [] });
  });
});

describe('_check_shop_payment_completion (website_checkout_step.py:164-178)', () => {
  test('an invalid commitment date goes back to checkout', () => {
    expect(
      checkCheckoutStepCompletion('/shop/payment', order({ isCommitmentDateValid: false })),
    ).toEqual({ redirect: '/shop/checkout', alerts: [] });
  });

  test('changed prices go back to the payment page', () => {
    expect(
      checkCheckoutStepCompletion('/shop/payment', order({ cartTaxesAndPricesChanged: true })),
    ).toEqual({ redirect: '/shop/payment', alerts: [] });
  });

  test('an unknown step has nothing to validate', () => {
    expect(checkCheckoutStepCompletion('/shop/unknown', order())).toEqual({ alerts: [] });
  });
});

describe('validate_checkout_progress (website_checkout_step.py:61-78)', () => {
  test('the previous steps are checked in ascending sequence', () => {
    const result = validateCheckoutProgress(steps, '/shop/checkout', 1, order());
    expect(result.redirect).toBeUndefined();
  });

  test('the first incomplete previous step redirects and its alert is kept', () => {
    const result = validateCheckoutProgress(
      steps,
      '/shop/payment',
      1,
      order({ deliveryAddress: { id: 7, canBeEditedByCustomer: true, isComplete: false } }),
    );
    expect(result.redirect).toBe('/shop/address?partner_id=7&address_type=delivery');
    expect(result.alerts).toEqual([{ level: 'warning', message: DELIVERY_ADDRESS_WARNING }]);
  });

  test('a missing current step checks nothing', () => {
    expect(validateCheckoutProgress(steps, '/shop/missing', 1, order())).toEqual({ alerts: [] });
  });
});
