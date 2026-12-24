import { describe, expect, test } from 'bun:test';

import {
  buildCheckoutSessionPayload,
  buildReturnUrl,
  type CheckoutSessionInput,
} from '@odoo/addon-payment-worldline';

const RETURN_URL = 'https://example.com/payment/worldline/return?provider_id=7';

function checkoutInput(overrides: Partial<CheckoutSessionInput> = {}): CheckoutSessionInput {
  return {
    baseUrl: 'https://example.com',
    providerId: 7,
    reference: 'Test Transaction',
    amount: 1111.11,
    currency: { name: 'EUR', decimalPlaces: 2 },
    partner: {
      lang: 'en_US',
      name: 'John Doe',
      email: 'john@example.com',
      address: '1 Main Street',
      zip: '75001',
      city: 'Paris',
      stateName: 'Ile-de-France',
      countryCode: 'FR',
      phone: '+33123456789',
    },
    paymentMethod: { code: 'card', hasBrandIds: false },
    tokenize: true,
    ...overrides,
  };
}

describe('odoo.tools.urls.urljoin for the return URL', () => {
  test('joins the base and the return route', () => {
    expect(buildReturnUrl('https://example.com', 7)).toBe(RETURN_URL);
  });

  test('a trailing slash on the base does not double the slash', () => {
    expect(buildReturnUrl('https://example.com/', 7)).toBe(RETURN_URL);
  });
});

describe('_worldline_create_checkout_session (payment_transaction.py)', () => {
  test('a card payment sends the generic card input and restricts to cards', () => {
    const payload = buildCheckoutSessionPayload(checkoutInput());
    expect(payload).toEqual({
      hostedCheckoutSpecificInput: {
        locale: 'en_US',
        returnUrl: RETURN_URL,
        showResultPage: false,
        paymentProductFilters: { restrictTo: { groups: ['cards'] } },
      },
      order: {
        amountOfMoney: { amount: 111111, currencyCode: 'EUR' },
        customer: {
          billingAddress: {
            city: 'Paris',
            countryCode: 'FR',
            state: 'Ile-de-France',
            street: '1 Main Street',
            zip: '75001',
          },
          contactDetails: { emailAddress: 'john@example.com', phoneNumber: '+33123456789' },
          personalInformation: { name: { firstName: 'John', surname: 'Doe' } },
        },
        references: { descriptor: 'Test Transaction', merchantReference: 'Test Transaction' },
      },
      cardPaymentMethodSpecificInput: { authorizationMode: 'SALE', tokenize: true },
    });
  });

  test('a redirect payment method sends the redirect input with its product id', () => {
    const payload = buildCheckoutSessionPayload(
      checkoutInput({ paymentMethod: { code: 'ideal', hasBrandIds: true } }),
    );
    expect(payload.redirectPaymentMethodSpecificInput).toEqual({
      requiresApproval: false,
      paymentProductId: 809,
      redirectionData: { returnUrl: RETURN_URL },
    });
    expect(payload.cardPaymentMethodSpecificInput).toBeUndefined();
    expect(payload.hostedCheckoutSpecificInput.paymentProductFilters).toBeUndefined();
  });

  test('a non-card method without brands sends its product id in the card input', () => {
    const payload = buildCheckoutSessionPayload(
      checkoutInput({ paymentMethod: { code: 'amex', hasBrandIds: false } }),
    );
    expect(payload.cardPaymentMethodSpecificInput).toEqual({
      authorizationMode: 'SALE',
      tokenize: true,
      paymentProductId: 2,
    });
    expect(payload.hostedCheckoutSpecificInput.paymentProductFilters).toBeUndefined();
  });

  test('an unknown non-card method without brands falls back to product id 0', () => {
    const payload = buildCheckoutSessionPayload(
      checkoutInput({ paymentMethod: { code: 'unknown', hasBrandIds: false } }),
    );
    expect(payload.cardPaymentMethodSpecificInput?.paymentProductId).toBe(0);
  });

  test('a method with brands restricts the hosted page to cards', () => {
    const payload = buildCheckoutSessionPayload(
      checkoutInput({ paymentMethod: { code: 'visa', hasBrandIds: true } }),
    );
    expect(payload.cardPaymentMethodSpecificInput).toEqual({
      authorizationMode: 'SALE',
      tokenize: true,
    });
    expect(payload.hostedCheckoutSpecificInput.paymentProductFilters).toEqual({
      restrictTo: { groups: ['cards'] },
    });
  });

  test('empty partner values become empty strings and a null country code', () => {
    const payload = buildCheckoutSessionPayload(
      checkoutInput({
        partner: { countryCode: '' },
        paymentMethod: { code: 'card', hasBrandIds: false },
      }),
    );
    expect(payload.hostedCheckoutSpecificInput.locale).toBe('');
    expect(payload.order.customer.billingAddress).toEqual({
      city: '',
      countryCode: null,
      state: '',
      street: '',
      zip: '',
    });
    expect(payload.order.customer.personalInformation.name).toEqual({
      firstName: '',
      surname: '',
    });
  });
});
