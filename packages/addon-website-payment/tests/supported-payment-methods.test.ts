import { describe, expect, test } from 'bun:test';

import {
  castAsInt,
  deduplicatePaymentMethodsByCode,
  expandPrimaryPaymentMethods,
  type PaymentMethodRecord,
  selectSupportedPaymentMethods,
  sortPaymentMethodsByDisplayOrder,
  supportedPaymentMethodsCacheControl,
} from '../index';

// Odoo 20 source:
// addons/website_payment/controllers/portal.py:15-64,
// addons/payment/controllers/portal.py:515-527 (_cast_as_int),
// addons/payment/models/payment_method.py:222-247, 263-273.

function method(
  values: Partial<PaymentMethodRecord> & Pick<PaymentMethodRecord, 'code' | 'id' | 'name'>,
): PaymentMethodRecord {
  return {
    active: true,
    sequence: 10,
    providerSequence: 1,
    providerName: 'Provider',
    ...values,
  };
}

describe('castAsInt (payment/controllers/portal.py:515-527)', () => {
  test('integers are cast', () => {
    expect(castAsInt('3')).toBe(3);
    expect(castAsInt(' 12 ')).toBe(12);
    expect(castAsInt('+4')).toBe(4);
    expect(castAsInt('-2')).toBe(-2);
    expect(castAsInt('1_000')).toBe(1000);
  });

  test('values Python int() rejects are null', () => {
    for (const value of ['abc', '', '2.5', '12abc', '1__0', '_1', null, undefined, {}, []]) {
      expect(castAsInt(value)).toBeNull();
    }
  });

  test('non-string values follow int()', () => {
    expect(castAsInt(true)).toBe(1);
    expect(castAsInt(false)).toBe(0);
    expect(castAsInt(3.9)).toBe(3);
    expect(castAsInt(-3.9)).toBe(-3);
    expect(castAsInt(Number.NaN)).toBeNull();
    expect(castAsInt(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('sortPaymentMethodsByDisplayOrder (payment_method.py:263-273)', () => {
  test('provider sequence, provider name, method sequence, method name', () => {
    const paypal = method({
      id: 2,
      code: 'paypal',
      name: 'PayPal',
      providerSequence: 1,
      providerName: 'PayPal',
    });
    const amex = method({
      id: 4,
      code: 'amex',
      name: 'Amex',
      providerSequence: 2,
      providerName: 'Adyen',
    });
    const visa = method({
      id: 3,
      code: 'visa',
      name: 'Visa',
      sequence: 1,
      providerSequence: 2,
      providerName: 'Stripe',
    });
    const card = method({
      id: 1,
      code: 'card',
      name: 'Card',
      sequence: 10,
      providerSequence: 2,
      providerName: 'Stripe',
    });
    expect(
      sortPaymentMethodsByDisplayOrder([card, paypal, visa, amex]).map((entry) => entry.id),
    ).toEqual([2, 4, 3, 1]);
  });

  test('the sort is stable for equal keys', () => {
    const first = method({ id: 1, code: 'a', name: 'A' });
    const second = method({ id: 2, code: 'b', name: 'B' });
    expect(sortPaymentMethodsByDisplayOrder([first, second]).map((entry) => entry.id)).toEqual([
      1, 2,
    ]);
  });
});

describe('deduplicatePaymentMethodsByCode (payment_method.py:222-247)', () => {
  test('the best-ranked method of each code is kept', () => {
    const cardLow = method({
      id: 1,
      code: 'card',
      name: 'Card',
      sequence: 10,
      providerSequence: 2,
    });
    const cardHigh = method({
      id: 2,
      code: 'card',
      name: 'Card',
      sequence: 99,
      providerSequence: 1,
    });
    const paypal = method({
      id: 3,
      code: 'paypal',
      name: 'PayPal',
      providerSequence: 1,
      providerName: 'PayPal',
    });
    expect(
      deduplicatePaymentMethodsByCode([cardLow, paypal, cardHigh]).map((entry) => entry.id),
    ).toEqual([3, 2]);
  });
});

describe('expandPrimaryPaymentMethods (portal.py:43-46)', () => {
  const activeBrand = method({ id: 10, code: 'visa', name: 'Visa' });
  const inactiveBrand = method({ id: 11, code: 'amex', name: 'Amex', active: false });
  const withBrands = method({
    id: 1,
    code: 'card',
    name: 'Card',
    brandIds: [activeBrand, inactiveBrand],
  });
  const noBrands = method({ id: 2, code: 'paypal', name: 'PayPal' });
  const inactivePrimary = method({ id: 3, code: 'transfer', name: 'Transfer', active: false });
  const allBrandsInactive = method({
    id: 4,
    code: 'card2',
    name: 'Card 2',
    brandIds: [inactiveBrand],
  });

  test('active primary methods expand to their active brands or themselves', () => {
    expect(
      expandPrimaryPaymentMethods([withBrands, noBrands, inactivePrimary, allBrandsInactive]).map(
        (entry) => entry.id,
      ),
    ).toEqual([10, 2]);
  });
});

describe('selectSupportedPaymentMethods (portal.py:29, 43-48)', () => {
  const visa = method({ id: 10, code: 'visa', name: 'Visa', sequence: 20 });
  const mastercard = method({ id: 11, code: 'mastercard', name: 'Mastercard', sequence: 10 });
  const visaBrand = method({ id: 12, code: 'visa', name: 'Visa brand', sequence: 5 });
  const paypal = method({ id: 2, code: 'paypal', name: 'PayPal', sequence: 30 });
  const primaryPaymentMethods = [
    method({ id: 1, code: 'card', name: 'Card', brandIds: [visa, mastercard] }),
    paypal,
    method({ id: 3, code: 'card2', name: 'Card 2', brandIds: [visaBrand] }),
  ];

  test('brands are expanded, codes deduplicated, then the limit applied', () => {
    expect(
      selectSupportedPaymentMethods({ primaryPaymentMethods }).map((entry) => entry.id),
    ).toEqual([12, 11, 2]);
    expect(
      selectSupportedPaymentMethods({ primaryPaymentMethods, limit: '2' }).map((entry) => entry.id),
    ).toEqual([12, 11]);
  });

  test('the limit follows Python slicing', () => {
    expect(selectSupportedPaymentMethods({ primaryPaymentMethods, limit: '0' })).toEqual([]);
    expect(
      selectSupportedPaymentMethods({ primaryPaymentMethods, limit: '-1' }).map(
        (entry) => entry.id,
      ),
    ).toEqual([12, 11]);
    expect(selectSupportedPaymentMethods({ primaryPaymentMethods, limit: '-3' })).toEqual([]);
    expect(
      selectSupportedPaymentMethods({ primaryPaymentMethods, limit: 'abc' }).map(
        (entry) => entry.id,
      ),
    ).toEqual([12, 11, 2]);
    expect(
      selectSupportedPaymentMethods({ primaryPaymentMethods, limit: null }).map(
        (entry) => entry.id,
      ),
    ).toEqual([12, 11, 2]);
  });
});

describe('supportedPaymentMethodsCacheControl (portal.py:54-60)', () => {
  test('internal users get no cache, others a 7-day public cache', () => {
    expect(supportedPaymentMethodsCacheControl(true)).toBe('no-cache');
    expect(supportedPaymentMethodsCacheControl(false)).toBe(
      'public, max-age=604800, stale-while-revalidate=86400',
    );
  });
});
