import { describe, expect, test } from 'bun:test';

import {
  applyUpdatesPlan,
  extractAmountData,
  extractTokenValues,
  hasTokenValues,
} from '@odoo/addon-payment-razorpay';

const reference = 'Test Transaction';

// payment_transaction.py:363-487 and the addon's transaction tests.
describe('_apply_updates', () => {
  const base = {
    providerCode: 'razorpay',
    state: 'pending',
    hasToken: false,
    sourceTransactionReference: null,
    reference,
    captureManually: false,
    allowTokenization: true,
    paymentMethodCodes: ['upi', 'card'],
  };
  const payment = {
    id: 'pay_123',
    notes: { reference },
    status: 'captured',
    method: 'upi',
  };

  test('another provider delegates', () => {
    expect(applyUpdatesPlan({ ...base, paymentData: payment, providerCode: 'stripe' })).toBeNull();
  });

  test('incomplete data asks for the entity first', () => {
    expect(applyUpdatesPlan({ ...base, paymentData: { razorpay_payment_id: 'pay_123' } })).toEqual([
      { type: 'fetchEntity', paymentId: 'pay_123' },
    ]);
  });

  test('a captured payment confirms the transaction (the Odoo test)', () => {
    expect(applyUpdatesPlan({ ...base, paymentData: payment })).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setPaymentMethod', code: 'upi' },
      { type: 'setDone' },
    ]);
  });

  test('a confirmed transaction keeps its reference and payment method', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        state: 'done',
        paymentData: {
          id: 'pay_987',
          notes: { reference },
          status: 'failed',
          method: 'netbanking',
        },
      }),
    ).toEqual([{ type: 'setError', message: '' }]);
  });

  test('pending, authorized and failed statuses set their states', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { ...payment, status: 'pending' },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'pay_123' }, { type: 'setPending' }]);
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        captureManually: true,
        paymentData: { ...payment, status: 'authorized' },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'pay_123' }, { type: 'setAuthorized' }]);
    // Without manual capture an authorized payment does not change the state.
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { ...payment, status: 'authorized' },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'pay_123' }]);
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { ...payment, status: 'failed' },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setError', message: '' },
    ]);
  });

  test('an unsupported status is an error', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { ...payment, status: 'weird' },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setError', message: 'Razorpay: Received data with invalid status: weird' },
    ]);
  });

  test('a missing status is an error for the missing status and the invalid None status', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { id: 'pay_123', notes: { reference } },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setError', message: 'Received data with missing status.' },
      { type: 'setError', message: 'Razorpay: Received data with invalid status: None' },
    ]);
  });

  test('tokenization is requested when the provider created a token', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: { ...payment, token_id: 'token_404' },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setTokenize' },
      { type: 'setDone' },
    ]);
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        hasToken: true,
        paymentData: { ...payment, token_id: 'token_404' },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'pay_123' }, { type: 'setDone' }]);
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        allowTokenization: false,
        paymentData: { ...payment, token_id: 'token_404' },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'pay_123' }, { type: 'setDone' }]);
  });

  test('the card network is mapped through the payment method codes', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: ['visa'],
        paymentData: { ...payment, method: 'card', card: { network: 'VISA' } },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setPaymentMethod', code: 'visa' },
      { type: 'setDone' },
    ]);
  });

  test('Razorpay wallet maps to wallets_india', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: ['wallets_india'],
        paymentData: { ...payment, method: 'wallet' },
      }),
    ).toEqual([
      { type: 'setProviderReference', value: 'pay_123' },
      { type: 'setPaymentMethod', code: 'wallets_india' },
      { type: 'setDone' },
    ]);
  });

  test('a wrong reference is forbidden', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentData: { ...payment, notes: { reference: 'other' } },
      }),
    ).toEqual([{ type: 'forbidden' }]);
  });

  test('a refund skips the reference check', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentMethodCodes: [],
        paymentData: {
          id: 'rfd_456',
          entity_type: 'refund',
          notes: { reference: 'other' },
          status: 'processed',
        },
      }),
    ).toEqual([{ type: 'setProviderReference', value: 'rfd_456' }, { type: 'setDone' }]);
  });

  test('a missing entity id is an error', () => {
    expect(
      applyUpdatesPlan({
        ...base,
        paymentData: { id: '', notes: { reference }, status: 'captured' },
      }),
    ).toEqual([{ type: 'setError', message: 'Received data with missing entity id.' }]);
  });
});

describe('_extract_amount_data', () => {
  test('redirect data without amount or currency yields nothing', () => {
    expect(extractAmountData({ razorpay_payment_id: 'pay_123' }, 2)).toBeNull();
    expect(extractAmountData({ amount: 100 }, 2)).toBeNull();
  });

  test('otherwise the major amount and currency code', () => {
    expect(extractAmountData({ amount: 111111, currency: 'INR' }, 2)).toEqual({
      amount: 1111.11,
      currency_code: 'INR',
    });
  });
});

describe('_extract_token_values', () => {
  const base = { hasToken: false, allowTokenization: true, paymentMethodCode: 'card' };

  test('the Odoo test: a card without last4 has null details', () => {
    expect(
      extractTokenValues({
        ...base,
        paymentData: { token_id: 'token_404', customer_id: 'cust_123' },
      }),
    ).toEqual({ payment_details: null, provider_ref: 'cust_123,token_404' });
  });

  test('card last4, UPI vpa suffix and other codes', () => {
    expect(
      extractTokenValues({
        ...base,
        paymentData: {
          token_id: 't',
          customer_id: 'c',
          card: { last4: '4242' },
        },
      }),
    ).toEqual({ payment_details: '4242', provider_ref: 'c,t' });
    expect(
      extractTokenValues({
        ...base,
        paymentMethodCode: 'upi',
        paymentData: { token_id: 't', customer_id: 'c', vpa: 'abc@bank' },
      }),
    ).toEqual({ payment_details: 'c@bank', provider_ref: 'c,t' });
    expect(
      extractTokenValues({
        ...base,
        paymentMethodCode: 'netbanking',
        paymentData: { token_id: 't', customer_id: 'c' },
      }),
    ).toEqual({ payment_details: 'netbanking', provider_ref: 'c,t' });
  });

  test('nothing is extracted when a token exists, tokenization is off or no token id', () => {
    const paymentData = { token_id: 't', customer_id: 'c' };
    expect(extractTokenValues({ ...base, hasToken: true, paymentData })).toEqual({});
    expect(extractTokenValues({ ...base, allowTokenization: false, paymentData })).toEqual({});
    expect(extractTokenValues({ ...base, paymentData: { customer_id: 'c' } })).toEqual({});
  });

  test('hasTokenValues distinguishes values from Odoo {}', () => {
    expect(hasTokenValues({})).toBe(false);
    expect(hasTokenValues({ payment_details: null, provider_ref: 'c,t' })).toBe(true);
  });
});
