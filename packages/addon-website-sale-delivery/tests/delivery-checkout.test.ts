// Odoo 20 sources:
//   odoo-old/addons/website_sale/controllers/delivery.py:20-132
//   odoo-old/addons/website_sale/controllers/main.py:1205-1263
import { describe, expect, test } from 'bun:test';

import {
  canSkipDeliveryStep,
  CHANGE_DELIVERY_METHOD_ERROR,
  checkCanChangeDeliveryMethod,
  checkDeliveryRateRequest,
  DELIVERY_METHOD_NOT_COMPATIBLE_ERROR,
  EMPTY_CART_ERROR,
  getDeliveryFormValues,
  shouldRefreshDeliveryMethodOnCheckout,
  useDeliveryAsBilling,
} from '../index';

describe('checkCanChangeDeliveryMethod (controllers/delivery.py:44-59)', () => {
  const base = { deliveryMethodId: 2, currentCarrierId: 1, availableMethodIds: [1, 2] };

  test('a pending transaction blocks the change', () => {
    expect(
      checkCanChangeDeliveryMethod({ ...base, transactionStates: ['draft', 'pending'] }),
    ).toEqual({ canChange: false, error: CHANGE_DELIVERY_METHOD_ERROR });
  });

  test('draft, cancel and error transactions allow it', () => {
    expect(
      checkCanChangeDeliveryMethod({ ...base, transactionStates: ['draft', 'cancel', 'error'] }),
    ).toEqual({ canChange: true });
  });

  test('the already selected method needs no change', () => {
    expect(
      checkCanChangeDeliveryMethod({
        ...base,
        deliveryMethodId: 1,
        transactionStates: ['pending'],
      }),
    ).toEqual({ canChange: false });
  });

  test('a method that is not available needs no change', () => {
    expect(
      checkCanChangeDeliveryMethod({
        ...base,
        deliveryMethodId: 3,
        transactionStates: ['pending'],
      }),
    ).toEqual({ canChange: false });
  });
});

describe('checkDeliveryRateRequest (controllers/delivery.py:108-117)', () => {
  test('an empty cart is an error', () => {
    expect(
      checkDeliveryRateRequest({ cartExists: false, deliveryMethodId: 1, availableMethodIds: [] }),
    ).toBe(EMPTY_CART_ERROR);
  });

  test('an incompatible method is an error', () => {
    expect(
      checkDeliveryRateRequest({ cartExists: true, deliveryMethodId: 2, availableMethodIds: [1] }),
    ).toBe(DELIVERY_METHOD_NOT_COMPATIBLE_ERROR);
  });

  test('a compatible method passes', () => {
    expect(
      checkDeliveryRateRequest({ cartExists: true, deliveryMethodId: 1, availableMethodIds: [1] }),
    ).toBeNull();
  });
});

describe('canSkipDeliveryStep (controllers/main.py:1222-1225)', () => {
  test('only a cart with deliverable products needs the delivery step', () => {
    expect(canSkipDeliveryStep(false)).toBe(true);
    expect(canSkipDeliveryStep(true)).toBe(false);
  });
});

describe('shouldRefreshDeliveryMethodOnCheckout (controllers/main.py:1226-1235)', () => {
  test('no carrier refreshes', () => {
    expect(
      shouldRefreshDeliveryMethodOnCheckout({
        carrierId: null,
        rateSuccess: true,
        amountDelivery: 5,
        ratePrice: 5,
      }),
    ).toBe(true);
  });

  test('a failed rate refreshes', () => {
    expect(
      shouldRefreshDeliveryMethodOnCheckout({
        carrierId: 1,
        rateSuccess: false,
        amountDelivery: 5,
        ratePrice: 5,
      }),
    ).toBe(true);
  });

  test('a changed delivery amount refreshes', () => {
    expect(
      shouldRefreshDeliveryMethodOnCheckout({
        carrierId: 1,
        rateSuccess: true,
        amountDelivery: 5,
        ratePrice: 6,
      }),
    ).toBe(true);
  });

  test('an up-to-date amount does not refresh', () => {
    expect(
      shouldRefreshDeliveryMethodOnCheckout({
        carrierId: 1,
        rateSuccess: true,
        amountDelivery: 5,
        ratePrice: 5,
      }),
    ).toBe(false);
  });
});

describe('getDeliveryFormValues (controllers/delivery.py:20-27)', () => {
  test('exposes the methods and the selected id', () => {
    expect(
      getDeliveryFormValues({ deliveryMethodIds: [1, 2], selectedDeliveryMethodId: 2 }),
    ).toEqual({ delivery_methods: [1, 2], selected_dm_id: 2 });
  });

  test('no selection is false, like an empty recordset id', () => {
    expect(
      getDeliveryFormValues({ deliveryMethodIds: [1], selectedDeliveryMethodId: null }),
    ).toEqual({ delivery_methods: [1], selected_dm_id: false });
  });
});

describe('useDeliveryAsBilling (controllers/main.py:1256-1258)', () => {
  test('the same partner is used for delivery and billing', () => {
    expect(useDeliveryAsBilling(3, 3)).toBe(true);
    expect(useDeliveryAsBilling(3, 4)).toBe(false);
  });
});
