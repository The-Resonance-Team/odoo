import { describe, expect, test } from 'bun:test';

import {
  computeContactFormHasPaymentStep,
  computeMainValuesHasPaymentStep,
  planBoothRegistrationConfirm,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/controllers/event_booth.py.

describe('computeContactFormHasPaymentStep (event_booth.py:55-60)', () => {
  test('true when cart already has a total', () => {
    expect(computeContactFormHasPaymentStep({ cartAmountTotal: 10, boothCategoryPrice: 0 })).toBe(
      true,
    );
  });

  test('true when the booth category has a price', () => {
    expect(computeContactFormHasPaymentStep({ cartAmountTotal: 0, boothCategoryPrice: 100 })).toBe(
      true,
    );
  });

  test('false when neither cart nor category has a price', () => {
    expect(computeContactFormHasPaymentStep({ cartAmountTotal: 0, boothCategoryPrice: 0 })).toBe(
      false,
    );
  });
});

describe('computeMainValuesHasPaymentStep (event_booth.py:62-67)', () => {
  test('true when cart already has a total', () => {
    expect(
      computeMainValuesHasPaymentStep({ cartAmountTotal: 5, availableBoothCategoryPrices: [0, 0] }),
    ).toBe(true);
  });

  test('true when any available category has a price', () => {
    expect(
      computeMainValuesHasPaymentStep({
        cartAmountTotal: 0,
        availableBoothCategoryPrices: [0, 50, 0],
      }),
    ).toBe(true);
  });

  test('false when no cart total and no priced category', () => {
    expect(
      computeMainValuesHasPaymentStep({
        cartAmountTotal: 0,
        availableBoothCategoryPrices: [0, 0],
      }),
    ).toBe(false);
    expect(computeMainValuesHasPaymentStep({ cartAmountTotal: 0, availableBoothCategoryPrices: [] })).toBe(
      false,
    );
  });
});

describe('planBoothRegistrationConfirm (event_booth.py:44-53)', () => {
  test('redirects to cart when the order has a total', () => {
    expect(planBoothRegistrationConfirm({ cartAmountTotal: 100 })).toEqual({
      action: 'redirect_to_cart',
    });
  });

  test('confirms the order when the total is zero', () => {
    expect(planBoothRegistrationConfirm({ cartAmountTotal: 0 })).toEqual({
      action: 'confirm_order',
    });
  });
});
