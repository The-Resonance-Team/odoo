import { describe, expect, test } from 'bun:test';

import {
  CUSTOMER_LEFT_MESSAGE,
  extractAmountData,
  extractReference,
  extractTokenValues,
  getPaymentUpdatePlan,
  getPaypal3dsPolicy,
  getRenderingValues,
  getSpecificProcessingValuesMode,
  getSpecificRenderingValuesMode,
  PAYMENT_DECLINED_MESSAGE,
  selectPayerActionUrl,
} from '@odoo/addon-payment-paypal';

describe('provider-specific flow selection', () => {
  const base = { providerCode: 'paypal', operation: 'online_direct', paymentMethodCode: 'paypal' };

  test('processing values', () => {
    expect(getSpecificProcessingValuesMode({ ...base, providerCode: 'stripe' })).toBe('default');
    expect(getSpecificProcessingValuesMode(base)).toBe('order');
    expect(
      getSpecificProcessingValuesMode({
        ...base,
        operation: 'validation',
        paymentMethodCode: 'card',
      }),
    ).toBe('card_validation');
    expect(getSpecificProcessingValuesMode({ ...base, operation: 'validation' })).toBe('default');
    expect(getSpecificProcessingValuesMode({ ...base, operation: 'online_redirect' })).toBe(
      'default',
    );
  });

  test('rendering values', () => {
    expect(getSpecificRenderingValuesMode({ ...base, providerCode: 'stripe' })).toBe('default');
    expect(getSpecificRenderingValuesMode({ ...base, operation: 'validation' })).toBe(
      'setup_token',
    );
    expect(
      getSpecificRenderingValuesMode({
        ...base,
        operation: 'validation',
        paymentMethodCode: 'card',
      }),
    ).toBe('default');
    expect(getSpecificRenderingValuesMode(base)).toBe('order');
  });

  test('payer action link selection and rendering values', () => {
    const payerActionUrl = 'https://www.sandbox.paypal.com/payment/bancontact?token=123DUMMY456';
    const links = [
      { rel: 'self', href: 'https://api-m.sandbox.paypal.com/v2/checkout/orders/123' },
      { rel: 'payer-action', href: payerActionUrl, method: 'GET' },
      { rel: 'approve', href: 'https://www.sandbox.paypal.com/approve?token=SETUP' },
    ];
    expect(selectPayerActionUrl(links, false)).toBe(payerActionUrl);
    expect(selectPayerActionUrl(links, true)).toBe(
      'https://www.sandbox.paypal.com/approve?token=SETUP',
    );
    expect(getRenderingValues(links, false)).toEqual({
      api_url: payerActionUrl,
      http_method: 'get',
      url_params: { token: '123DUMMY456' },
    });
    expect(() => selectPayerActionUrl([], false)).toThrow();
  });

  test('3DS policy follows the config parameter', () => {
    expect(getPaypal3dsPolicy(true)).toBe('SCA_ALWAYS');
    expect(getPaypal3dsPolicy(false)).toBe('SCA_WHEN_REQUIRED');
  });
});

describe('_apply_updates plan', () => {
  test('empty payment data cancels with the left-page message', () => {
    expect(getPaymentUpdatePlan(null)).toEqual({
      action: 'cancel',
      stateMessage: CUSTOMER_LEFT_MESSAGE,
    });
  });

  test('vault notifications carry no payment state', () => {
    expect(
      getPaymentUpdatePlan({ event_type: 'VAULT.PAYMENT-TOKEN.CREATED', status: 'COMPLETED' }),
    ).toEqual({ action: 'ignore' });
  });

  test('payer action and pending statuses', () => {
    expect(
      getPaymentUpdatePlan({
        id: 'O1',
        status: 'PAYER_ACTION_REQUIRED',
        landing_route: '/payment/status',
        payment_source: { bancontact: {} },
      }),
    ).toEqual({
      action: 'pending',
      providerReference: 'O1',
      paypalType: null,
      paymentMethodCode: 'bancontact',
      landingRoute: '/payment/status',
    });
    expect(
      getPaymentUpdatePlan({ id: 'O1', status: 'PENDING', pending_reason: 'multi_currency' }),
    ).toMatchObject({ action: 'pending', stateMessage: 'multi_currency' });
    expect(getPaymentUpdatePlan({ status: 'APPROVED' })).toMatchObject({ action: 'pending' });
  });

  test('done, canceled and error statuses', () => {
    expect(
      getPaymentUpdatePlan({ id: 'CAP1', txn_type: 'CAPTURE', status: 'COMPLETED' }),
    ).toMatchObject({
      action: 'done',
      providerReference: 'CAP1',
      paypalType: 'CAPTURE',
    });
    expect(getPaymentUpdatePlan({ status: 'VOIDED' })).toMatchObject({ action: 'canceled' });
    expect(getPaymentUpdatePlan({ status: 'DECLINED' })).toMatchObject({
      action: 'error',
      stateMessage: PAYMENT_DECLINED_MESSAGE,
    });
    expect(
      getPaymentUpdatePlan({ status: 'FAILED', state_message: 'declined by issuer' }),
    ).toMatchObject({ action: 'error', stateMessage: 'declined by issuer' });
  });

  test('an unknown or missing status errors with the Odoo message', () => {
    expect(getPaymentUpdatePlan({ status: 'FOO' })).toMatchObject({
      action: 'error',
      stateMessage: 'Received data with invalid payment status: FOO',
    });
    expect(getPaymentUpdatePlan({})).toMatchObject({
      action: 'error',
      stateMessage: 'Received data with invalid payment status: None',
    });
  });
});

describe('amount, reference and token extraction', () => {
  test('amount and currency, null for vault events', () => {
    expect(extractAmountData({ amount: { value: '23.0', currency_code: 'EUR' } })).toEqual({
      amount: 23,
      currency_code: 'EUR',
    });
    expect(
      extractAmountData({ event_type: 'VAULT.PAYMENT-TOKEN.CREATED', amount: { value: '1' } }),
    ).toBeNull();
    expect(() => extractAmountData({ amount: {} })).toThrow(TypeError);
  });

  test('reference id', () => {
    expect(extractReference({ reference_id: 'REF1' })).toBe('REF1');
    expect(extractReference({})).toBeNull();
  });

  test('token values', () => {
    const vault = (vaultData: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
      payment_source: {
        paypal: { attributes: { vault: vaultData }, ...extra },
      },
    });
    expect(extractTokenValues(vault({ status: 'APPROVED' }), 'paypal')).toEqual({});
    expect(extractTokenValues(vault({}), 'paypal')).toEqual({});
    expect(extractTokenValues(vault({ id: 'V1' }, { last_digits: '4242' }), 'paypal')).toEqual({
      provider_ref: 'V1',
      payment_details: '4242',
    });
    expect(
      extractTokenValues(vault({ id: 'V1' }, { name: { given_name: 'John' } }), 'paypal'),
    ).toEqual({ provider_ref: 'V1', payment_details: 'John' });
    expect(
      extractTokenValues(vault({ id: 'V1' }, { email_address: 'buyer@example.com' }), 'paypal'),
    ).toEqual({ provider_ref: 'V1', payment_details: 'buyer@example.com' });
    expect(extractTokenValues({}, 'paypal')).toEqual({});
  });
});
