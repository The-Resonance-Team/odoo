// Odoo 20 sources:
// odoo-old/addons/website_sale/models/sale_order.py:1125-1600
import { describe, expect, test } from 'bun:test';

import {
  COMMITMENT_DATE_UNAVAILABLE_MULTIPLE,
  COMMITMENT_DATE_UNAVAILABLE_SINGLE,
  DELIVERY_METHOD_UNAVAILABLE_ALERT,
  MINIMUM_QTY_ALERT,
  NO_DELIVERY_METHOD_ALERT,
  NO_STOCK_ALERT,
  PREVENTED_SALE_LINE_ALERT,
  PREVENTED_SALE_ORDER_ALERT,
  getPreventedSaleLines,
  hasDeliverableProducts,
  isAnonymousCart,
  isCartReadyForCheckout,
  isCartReadyForDelivery,
  isCartReadyForPayment,
  isCommitmentDateValid,
} from '../index';

import type { CartFacts, CartLineFacts } from '../index';

function line(overrides: Partial<CartLineFacts> = {}): CartLineFacts {
  return {
    id: 1,
    productId: 10,
    isDelivery: false,
    isSellable: true,
    validityThrows: false,
    priceTotal: 110,
    priceSubtotal: 100,
    productUomQty: 1,
    availabilityOk: true,
    minimumQtyOk: true,
    ...overrides,
  };
}

function cart(overrides: Partial<CartFacts> = {}): CartFacts {
  return {
    lines: [line()],
    websitePreventSale: false,
    hasDeliverableProducts: true,
    carrierId: 1,
    deliveryMethodIds: [1, 2],
    ...overrides,
  };
}

describe('cart facts (sale_order.py:1125-1266)', () => {
  test('an anonymous cart is the public user partner', () => {
    expect(isAnonymousCart(5, 5)).toBe(true);
    expect(isAnonymousCart(5, 6)).toBe(false);
  });

  test('deliverable products need a product line and a non-service order', () => {
    expect(hasDeliverableProducts([10], false)).toBe(true);
    expect(hasDeliverableProducts([10], true)).toBe(false);
    expect(hasDeliverableProducts([], false)).toBe(false);
  });
});

describe('_get_prevented_sale_lines (sale_order.py:1365-1380)', () => {
  test('nothing is prevented without the website setting', () => {
    expect(
      getPreventedSaleLines({ lines: [line({ validityThrows: true })], websitePreventSale: false }),
    ).toEqual([]);
  });

  test('only sellable lines whose validity check raised are prevented', () => {
    const prevented = getPreventedSaleLines({
      lines: [
        line({ id: 1, validityThrows: true }),
        line({ id: 2, validityThrows: true, isSellable: false }),
        line({ id: 3, validityThrows: false }),
      ],
      websitePreventSale: true,
    });
    expect(prevented.map((candidate) => candidate.id)).toEqual([1]);
  });
});

describe('_is_cart_ready_for_checkout (sale_order.py:1277-1325)', () => {
  test('prevented products block with an order alert and a line alert', () => {
    const result = isCartReadyForCheckout(
      cart({ websitePreventSale: true, lines: [line({ id: 4, validityThrows: true })] }),
    );
    expect(result.ready).toBe(false);
    expect(result.alerts).toEqual([
      { level: 'danger', message: PREVENTED_SALE_ORDER_ALERT, blocking: true },
    ]);
    expect(result.lineAlerts).toEqual([
      { lineId: 4, level: 'danger', message: PREVENTED_SALE_LINE_ALERT },
    ]);
  });

  test('an empty cart is blocked unless it has non-delivery lines', () => {
    expect(
      isCartReadyForCheckout(cart({ hasDeliverableProducts: false, lines: [line()] })).ready,
    ).toBe(true);
    expect(
      isCartReadyForCheckout(
        cart({
          hasDeliverableProducts: false,
          lines: [line({ isDelivery: true })],
        }),
      ).ready,
    ).toBe(false);
  });

  test('unavailable stock blocks with a warning and the line warning', () => {
    const result = isCartReadyForCheckout(
      cart({
        lines: [line({ availabilityOk: false, availabilityWarning: 'Only 2 left.' })],
      }),
    );
    expect(result.ready).toBe(false);
    expect(result.alerts).toEqual([{ level: 'warning', message: NO_STOCK_ALERT }]);
    expect(result.lineAlerts).toEqual([{ lineId: 1, level: 'warning', message: 'Only 2 left.' }]);
  });

  test('a minimum quantity not reached blocks with a warning', () => {
    const result = isCartReadyForCheckout(
      cart({ lines: [line({ minimumQtyOk: false, minimumQtyWarning: 'Minimum is 3.' })] }),
    );
    expect(result.ready).toBe(false);
    expect(result.alerts).toEqual([{ level: 'warning', message: MINIMUM_QTY_ALERT }]);
    expect(result.lineAlerts).toEqual([{ lineId: 1, level: 'warning', message: 'Minimum is 3.' }]);
  });

  test('a cart that passes every check is ready', () => {
    expect(isCartReadyForCheckout(cart())).toEqual({ ready: true, alerts: [], lineAlerts: [] });
  });
});

describe('_is_cart_ready_for_delivery and _payment (sale_order.py:1327-1363)', () => {
  test('no delivery method is a blocking error', () => {
    expect(isCartReadyForDelivery(cart({ carrierId: false })).alerts).toEqual([
      { level: 'danger', message: NO_DELIVERY_METHOD_ALERT, blocking: true },
    ]);
  });

  test('a delivery method that disappeared is a blocking error', () => {
    expect(isCartReadyForDelivery(cart({ carrierId: 9 })).alerts).toEqual([
      { level: 'danger', message: DELIVERY_METHOD_UNAVAILABLE_ALERT, blocking: true },
    ]);
  });

  test('payment only checks delivery when deliverable products exist', () => {
    expect(
      isCartReadyForPayment(cart({ hasDeliverableProducts: false, carrierId: false })),
    ).toEqual({
      ready: true,
      alerts: [],
      lineAlerts: [],
    });
    expect(isCartReadyForPayment(cart({ carrierId: false })).ready).toBe(false);
    expect(isCartReadyForPayment(cart()).ready).toBe(true);
  });
});

describe('_is_commitment_date_valid (sale_order.py:1382-1409)', () => {
  test('no allowed date means any date is acceptable', () => {
    expect(
      isCommitmentDateValid({ commitmentDate: new Date('2026-12-20'), allowedDates: [] }),
    ).toEqual({
      valid: true,
    });
  });

  test('a date still in the allowed list is valid', () => {
    expect(
      isCommitmentDateValid({
        commitmentDate: new Date('2026-12-21T10:00:00Z'),
        allowedDates: ['2026-12-21', '2026-12-22'],
      }),
    ).toEqual({ valid: true });
  });

  test('a single allowed date explains the estimate is gone', () => {
    expect(
      isCommitmentDateValid({ commitmentDate: '2026-12-20', allowedDates: ['2026-12-23'] }),
    ).toEqual({
      valid: false,
      commitmentDate: '2026-12-23',
      alert: { level: 'danger', blocking: true, message: COMMITMENT_DATE_UNAVAILABLE_SINGLE },
    });
  });

  test('several allowed dates ask the customer to pick another one', () => {
    expect(
      isCommitmentDateValid({ commitmentDate: false, allowedDates: ['2026-12-23', '2026-12-24'] })
        .alert?.message,
    ).toBe(COMMITMENT_DATE_UNAVAILABLE_MULTIPLE);
  });
});
