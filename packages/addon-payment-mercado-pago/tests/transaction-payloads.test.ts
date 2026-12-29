import { describe, expect, test } from 'bun:test';

import {
  baseRequestPayload,
  cofPayload,
  convertAmount,
  paymentRequestPayload,
  preferenceRequestPayload,
  renderingValues,
  tokenPaymentRequestPayload,
} from '@odoo/addon-payment-mercado-pago';

// payment_transaction.py:21-203 (Odoo 20 @ 67611077d3ee); the Odoo test file
// is addons/payment_mercado_pago/tests/test_payment_transaction.py.

const base = {
  baseUrl: 'https://example.com',
  reference: 'REF-001',
  companyName: 'My Company',
} as const;

describe('_mercado_pago_prepare_base_request_payload (:129-143)', () => {
  test('reference, webhook URL and statement descriptor', () => {
    expect(baseRequestPayload(base)).toEqual({
      external_reference: 'REF-001',
      notification_url: 'https://example.com/payment/mercado_pago/webhook/REF-001',
      statement_descriptor: 'My Company',
    });
  });

  test('the reference is quoted with / left safe, like url_quote', () => {
    expect(baseRequestPayload({ ...base, reference: 'A/B C&D' }).notification_url).toBe(
      'https://example.com/payment/mercado_pago/webhook/A/B%20C%26D',
    );
  });
});

describe('_mercado_pago_prepare_preference_request_payload (:48-76)', () => {
  // test_no_item_missing_from_preference_request_payload
  test('no item is missing from the preference payload', () => {
    const returnUrl = 'https://example.com/payment/mercado_pago/return';
    expect(
      preferenceRequestPayload({
        ...base,
        currencyName: 'MXN',
        amount: 99.99,
        currencyMinorUnits: 2,
        partnerName: 'Jane Doe',
        partnerEmail: 'jane@example.com',
        partnerPhone: '555',
        partnerZip: '01000',
        partnerAddress: 'Main St',
      }),
    ).toEqual({
      external_reference: 'REF-001',
      notification_url: 'https://example.com/payment/mercado_pago/webhook/REF-001',
      statement_descriptor: 'My Company',
      auto_return: 'all',
      back_urls: { failure: returnUrl, pending: returnUrl, success: returnUrl },
      items: [{ currency_id: 'MXN', quantity: 1, title: 'REF-001', unit_price: 99.99 }],
      payer: {
        name: 'Jane Doe',
        email: 'jane@example.com',
        phone: { number: '555' },
        address: { street_name: 'Main St', zip_code: '01000' },
      },
    });
  });

  // test_cop_currency_rounding
  test('COP amounts are rounded down to integers', () => {
    const payload = preferenceRequestPayload({
      ...base,
      currencyName: 'COP',
      amount: 999.99,
      currencyMinorUnits: 2,
      partnerName: 'Jane Doe',
      partnerEmail: null,
      partnerPhone: null,
      partnerZip: null,
      partnerAddress: null,
    });
    expect(payload.items[0].unit_price).toBe(999);
  });
});

describe('_mercado_pago_convert_amount (:187-203)', () => {
  test('CURRENCY_DECIMALS overrides the ISO minor units', () => {
    expect(convertAmount(999.99, 'COP', 2)).toBe(999);
    expect(convertAmount(12.75, 'HNL', 2)).toBe(12);
    expect(convertAmount(1.999, 'NIO', 2)).toBe(1);
  });

  test('other currencies use the supplied minor units', () => {
    expect(convertAmount(999.99, 'MXN', 2)).toBe(999.99);
    expect(convertAmount(10.9, 'JPY', 0)).toBe(10);
    expect(convertAmount(-1.99, 'MXN', 2)).toBe(-1.99);
  });

  test('no decimal information leaves the amount unchanged', () => {
    expect(convertAmount(12.345, 'XYZ')).toBe(12.345);
    expect(convertAmount(12.345, 'XYZ', null)).toBe(12.345);
  });
});

describe('_mercado_pago_prepare_cof_payload (:106-127)', () => {
  // test_no_item_missing_from_tokenizing_request_payload (first payment)
  test('the first payment stores the credential', () => {
    expect(cofPayload({ tokenize: true, operation: 'online_direct' })).toEqual({
      type: 'CREDENTIAL_ON_FILE',
      sub_type: 'unscheduled',
      transaction_data: {
        first_transaction: true,
        storage: 'store',
        transaction_initiator: 'customer',
      },
    });
  });

  // test_token_payment_references_first_payment
  test('a stored token references the first referenced transaction', () => {
    expect(
      cofPayload({
        tokenize: false,
        operation: 'offline',
        firstTransactionReference: '1234567890',
      }),
    ).toEqual({
      type: 'CREDENTIAL_ON_FILE',
      sub_type: 'unscheduled',
      transaction_data: {
        first_transaction: false,
        storage: 'stored',
        transaction_initiator: 'merchant',
        reference: { id: '1234567890' },
      },
    });
  });

  test('a stored token without an earlier reference has no payload', () => {
    expect(cofPayload({ tokenize: false, operation: 'offline' })).toBeNull();
    expect(
      cofPayload({ tokenize: false, operation: 'offline', firstTransactionReference: null }),
    ).toBeNull();
  });

  test('an online operation is customer-initiated', () => {
    expect(
      cofPayload({ tokenize: false, operation: 'online_token', firstTransactionReference: '1' })
        ?.transaction_data.transaction_initiator,
    ).toBe('customer');
  });
});

describe('_mercado_pago_prepare_payment_request_payload (:78-104)', () => {
  // test_no_item_missing_from_tokenizing_request_payload
  test('no item is missing from the tokenizing payload', () => {
    const payload = paymentRequestPayload({
      ...base,
      partnerName: 'Jane Doe',
      partnerEmail: 'jane@example.com',
      currencyName: 'MXN',
      amount: 99.99,
      currencyMinorUnits: 2,
      tokenize: true,
      operation: 'online_direct',
    });
    expect(payload).toEqual({
      external_reference: 'REF-001',
      notification_url: 'https://example.com/payment/mercado_pago/webhook/REF-001',
      statement_descriptor: 'My Company',
      additional_info: {
        items: [{ title: 'REF-001', quantity: 1, unit_price: 99.99 }],
      },
      payer: { first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com' },
      point_of_interaction: {
        type: 'CREDENTIAL_ON_FILE',
        sub_type: 'unscheduled',
        transaction_data: {
          first_transaction: true,
          storage: 'store',
          transaction_initiator: 'customer',
        },
      },
    });
  });

  test('the partner name splits like split_partner_name', () => {
    const payload = paymentRequestPayload({
      ...base,
      partnerName: 'John Ronald Reuel Tolkien',
      partnerEmail: null,
      currencyName: 'MXN',
      amount: 1,
      currencyMinorUnits: 2,
      tokenize: false,
      operation: 'online_redirect',
    });
    expect(payload.payer.first_name).toBe('John Ronald Reuel');
    expect(payload.payer.last_name).toBe('Tolkien');
  });

  test('a single-word name has an empty last name', () => {
    const payload = paymentRequestPayload({
      ...base,
      partnerName: 'Prince',
      partnerEmail: null,
      currencyName: 'MXN',
      amount: 1,
      currencyMinorUnits: 2,
      tokenize: false,
      operation: 'online_redirect',
    });
    expect(payload.payer).toEqual({ first_name: 'Prince', last_name: '', email: null });
  });

  test('no point_of_interaction without tokenization', () => {
    const payload = paymentRequestPayload({
      ...base,
      partnerName: 'Jane Doe',
      partnerEmail: null,
      currencyName: 'MXN',
      amount: 1,
      currencyMinorUnits: 2,
      tokenize: false,
      operation: 'online_redirect',
    });
    expect('point_of_interaction' in payload).toBe(false);
  });
});

describe('_send_payment_request (:145-185)', () => {
  test('the token payment body', () => {
    const cof = cofPayload({ tokenize: true, operation: 'offline' });
    if (!cof) throw new Error('expected a cof payload');
    expect(
      tokenPaymentRequestPayload({
        ...base,
        cardTokenId: 'card-token',
        customerId: 'customer-1',
        amount: 25.5,
        currencyName: 'MXN',
        currencyMinorUnits: 2,
        cof,
      }),
    ).toEqual({
      external_reference: 'REF-001',
      notification_url: 'https://example.com/payment/mercado_pago/webhook/REF-001',
      statement_descriptor: 'My Company',
      additional_info: {
        items: [{ title: 'REF-001', quantity: 1, unit_price: 25.5 }],
      },
      transaction_amount: 25.5,
      token: 'card-token',
      installments: 1,
      payer: { type: 'customer', id: 'customer-1' },
      point_of_interaction: cof,
    });
  });

  test('no point_of_interaction without a cof payload', () => {
    const payload = tokenPaymentRequestPayload({
      ...base,
      cardTokenId: 't',
      customerId: null,
      amount: 1,
      currencyName: 'MXN',
      currencyMinorUnits: 2,
    });
    expect('point_of_interaction' in payload).toBe(false);
    expect(payload.payer.id).toBeNull();
  });
});

describe('_get_specific_rendering_values (:41-46)', () => {
  test('the redirect form values split the checkout URL parameters', () => {
    expect(renderingValues('https://checkout.mercadopago.com/abc?pref_id=123&second=1')).toEqual({
      api_url: 'https://checkout.mercadopago.com/abc?pref_id=123&second=1',
      http_method: 'get',
      url_params: { pref_id: '123', second: '1' },
    });
    expect(renderingValues('https://checkout.mercadopago.com/abc').url_params).toEqual({});
  });
});
