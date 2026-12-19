// Odoo 20 source: odoo-old/addons/website_sale/models/website.py:1138-1190.
import { describe, expect, test } from 'bun:test';

import {
  cartHasExtraStepCategory,
  getBreadcrumbCheckoutSteps,
  getCheckoutStepValues,
  getNextBreadcrumbStepHref,
} from '../index';

import type { CheckoutStep } from '../index';

function step(overrides: Partial<CheckoutStep> = {}): CheckoutStep {
  return {
    id: 1,
    stepHref: '/shop/cart',
    sequence: 10,
    websiteId: 1,
    isPublished: true,
    showInBreadcrumb: true,
    ...overrides,
  };
}

const steps: CheckoutStep[] = [
  step({ id: 1, stepHref: '/shop/cart', sequence: 10 }),
  step({ id: 2, stepHref: '/shop/address', sequence: 20 }),
  step({ id: 3, stepHref: '/shop/checkout', sequence: 30 }),
  step({ id: 4, stepHref: '/shop/payment', sequence: 40 }),
  step({ id: 5, stepHref: '/shop/extra_info', sequence: 50 }),
  step({ id: 6, stepHref: '/shop/confirmation', sequence: 60, showInBreadcrumb: false }),
  step({ id: 7, stepHref: '/shop/cart', sequence: 10, isPublished: false }),
];

describe('_cart_has_extra_step_category (website.py:1179-1188)', () => {
  test('without restricted categories the extra step applies', () => {
    expect(
      cartHasExtraStepCategory({
        restrictedCategoryIds: [],
        orderCategoryIds: [],
        isChildOf: () => false,
      }),
    ).toBe(true);
  });

  test('a cart category matching a restricted category keeps the extra step', () => {
    expect(
      cartHasExtraStepCategory({
        restrictedCategoryIds: [5],
        orderCategoryIds: [9, 12],
        isChildOf: (categoryId, restricted) => categoryId === 12 && restricted.includes(5),
      }),
    ).toBe(true);
  });

  test('no matching cart category hides the extra step', () => {
    expect(
      cartHasExtraStepCategory({
        restrictedCategoryIds: [5],
        orderCategoryIds: [9],
        isChildOf: () => false,
      }),
    ).toBe(false);
  });
});

describe('_get_allowed_checkout_steps_domain (website.py:1173-1177)', () => {
  test('only published steps of the website, in sequence order', () => {
    const allowed = getBreadcrumbCheckoutSteps(steps, 1, true);
    expect(allowed.map((candidate) => candidate.id)).toEqual([1, 2, 3, 4, 5]);
  });

  test('the extra info step is hidden without the matching category', () => {
    const allowed = getBreadcrumbCheckoutSteps(steps, 1, false);
    expect(allowed.map((candidate) => candidate.id)).toEqual([1, 2, 3, 4]);
  });

  test('the breadcrumb domain also requires show_in_breadcrumb', () => {
    const withConfirmation = getBreadcrumbCheckoutSteps(steps, 1, true);
    expect(withConfirmation.some((candidate) => candidate.stepHref === '/shop/confirmation')).toBe(
      false,
    );
  });
});

describe('_get_next_breadcrumb_step_href (website.py:1148-1158)', () => {
  test('the address step has no next href', () => {
    expect(getNextBreadcrumbStepHref('/shop/address', '/shop/checkout')).toBe(false);
  });

  test('the checkout step next href carries the skip flag', () => {
    expect(getNextBreadcrumbStepHref('/shop/cart', '/shop/checkout')).toBe(
      '/shop/checkout?try_skip_step=true',
    );
  });

  test('other steps keep their href and a missing next step is false', () => {
    expect(getNextBreadcrumbStepHref('/shop/cart', '/shop/address')).toBe('/shop/address');
    expect(getNextBreadcrumbStepHref('/shop/payment')).toBe(false);
  });
});

describe('_get_checkout_step_values (website.py:1106-1128)', () => {
  test('the address step is looked up as the checkout step', () => {
    const values = getCheckoutStepValues({
      href: '/shop/address',
      steps,
      websiteId: 1,
      hasExtraStepCategory: true,
    });
    expect(values.currentStepHref).toBe('/shop/checkout');
    expect(values.previousStep?.stepHref).toBe('/shop/address');
    expect(values.nextStep?.stepHref).toBe('/shop/payment');
    expect(values.nextStepHref).toBe(false);
  });

  test('the cart step has the address step next', () => {
    const values = getCheckoutStepValues({
      href: '/shop/cart',
      steps,
      websiteId: 1,
      hasExtraStepCategory: true,
    });
    expect(values.currentStepHref).toBe('/shop/cart');
    expect(values.previousStep).toBeUndefined();
    expect(values.nextStep?.stepHref).toBe('/shop/address');
    expect(values.nextStepHref).toBe('/shop/address');
  });
});
