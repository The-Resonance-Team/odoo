import { describe, expect, test } from 'bun:test';

import { prepareOrderPayload, preparePurchaseUnitsPayload } from '@odoo/addon-payment-paypal';
import type { PaypalCurrency, PaypalLineItem } from '@odoo/addon-payment-paypal';

const currency: PaypalCurrency = { name: 'EUR', decimalPlaces: 2, rounding: 0.01 };

function line(overrides: Partial<PaypalLineItem> = {}): PaypalLineItem {
  return { name: 'Chair', description: '', quantity: 1, total: 10, ...overrides };
}

describe('_paypal_prepare_purchase_units_payload', () => {
  test('reference, description, payee and merged shipping and items', () => {
    const lineItemsPayload = { amount: { currency_code: 'EUR', value: '10.0' } };
    expect(
      preparePurchaseUnitsPayload({
        reference: 'REF1',
        companyName: 'My Co',
        provider: {
          paypalEmailAccount: 'pay@example.com',
          companyName: 'Provider Co',
          companyEmail: 'biz@example.com',
        },
        shippingAddressValues: { shipping: { address: { country_code: 'US' } } },
        lineItemsPayload,
      }),
    ).toEqual({
      reference_id: 'REF1',
      description: 'My Co: REF1',
      payee: {
        display_data: { brand_name: 'Provider Co', business_email: 'biz@example.com' },
        email_address: 'pay@example.com',
      },
      shipping: { address: { country_code: 'US' } },
      amount: { currency_code: 'EUR', value: '10.0' },
    });
  });
});

describe('_paypal_prepare_order_payload', () => {
  const partner = {
    isPublic: false,
    email: 'jane@example.com',
    street: '1 Main St',
    street2: null,
    stateCode: 'CA',
    city: 'SF',
    zip: '94105',
    countryCode: 'US',
  };
  const common = {
    company: { name: 'My Co', countryCode: 'US' },
    provider: {
      paypalEmailAccount: 'pay@example.com',
      companyName: 'My Co',
      companyEmail: null,
    },
    reference: 'REF1',
    currency,
    amount: 10,
    lineItems: { line: line() },
    paymentSource: {
      paymentMethodCode: 'paypal',
      reference: 'REF1',
      partnerName: 'John Doe',
      token: null,
      tokenize: false,
      operation: 'online_direct',
      baseUrl: 'https://example.com',
      accessToken: 'tok',
      threeDsPolicy: 'SCA_WHEN_REQUIRED' as const,
    },
  };

  // Odoo tests/test_paypal.py::test_order_payload_values_for_public_user
  test('the public user sends the company country and no email', () => {
    const payload = prepareOrderPayload({
      ...common,
      partner: { ...partner, isPublic: true, countryCode: null },
    });
    const source = (payload.payment_source as Record<string, Record<string, unknown>>).paypal;
    expect(source.email_address).toBeUndefined();
    expect(source.address).toEqual({ country_code: 'US' });
  });

  // Odoo tests/test_paypal.py::test_provide_shipping_address
  test('a complete delivery address is provided to PayPal', () => {
    const shippingPartner = {
      email: 's@example.com',
      street: '40 Wall Street',
      street2: null,
      stateCode: 'NY',
      city: 'New York City',
      zip: '10005',
      countryCode: 'US',
      countryStateRequired: true,
      countryZipApplicability: 'required',
    };
    const payload = prepareOrderPayload({
      ...common,
      partner,
      shipping: { saleOrderShippingPartner: shippingPartner },
    });
    const purchaseUnit = (payload.purchase_units as Record<string, unknown>[])[0];
    expect((purchaseUnit.shipping as Record<string, unknown>).address).toEqual({
      address_line_1: '40 Wall Street',
      admin_area_1: 'NY',
      admin_area_2: 'New York City',
      postal_code: '10005',
      country_code: 'US',
    });
    const source = (payload.payment_source as Record<string, Record<string, unknown>>).paypal;
    expect((source.experience_context as Record<string, unknown>).shipping_preference).toBe(
      'SET_PROVIDED_ADDRESS',
    );
  });

  test('an incomplete delivery address is not sent', () => {
    const payload = prepareOrderPayload({
      ...common,
      partner,
      shipping: {
        saleOrderShippingPartner: {
          email: 's@example.com',
          street: '40 Wall Street',
          street2: null,
          stateCode: null,
          city: 'New York City',
          zip: '10005',
          countryCode: 'US',
          countryStateRequired: true,
          countryZipApplicability: 'required',
        },
      },
    });
    const purchaseUnit = (payload.purchase_units as Record<string, unknown>[])[0];
    expect(purchaseUnit.shipping).toBeUndefined();
    const source = (payload.payment_source as Record<string, Record<string, unknown>>).paypal;
    expect((source.experience_context as Record<string, unknown>).shipping_preference).toBe(
      'NO_SHIPPING',
    );
  });
});
