import { describe, expect, test } from 'bun:test';

import {
  applyPayuPaymentData,
  buildPayuRenderingValues,
  extractPayuAmountData,
  extractPayuReference,
  mapPayuPaymentMethodCode,
} from '../index';

// Odoo 20 sources: odoo-old/addons/payment_payu/tests/common.py and
// tests/test_payment_transaction.py (pinned 67611077d3ee). The expected
// payload hash was computed independently with Python's hashlib over the
// exact signature string, not with this package.

const baseUrl = 'http://localhost:8069';
const salt = 'test_salt';

describe('buildPayuRenderingValues (_get_specific_rendering_values, payment_transaction.py:16-50)', () => {
  test('builds the full signed redirect payload of the Odoo test', () => {
    const values = buildPayuRenderingValues({
      baseUrl,
      keyId: 'test_key_id',
      reference: 'Test Transaction',
      amount: '1111.11',
      partnerName: 'Norbert Buyer',
      partnerEmail: 'norbert.buyer@example.com',
      partnerPhone: '0032 12 34 56 78',
      paymentMethodCode: 'dummy',
      salt,
    });

    expect(values).toEqual({
      api_url: 'https://test.payu.in/_payment',
      url_params: {
        key: 'test_key_id',
        txnid: 'Test Transaction',
        amount: '1111.11',
        productinfo: 'Odoo Payment',
        firstname: 'Norbert',
        lastname: 'Buyer',
        email: 'norbert.buyer@example.com',
        phone: '0032 12 34 56 78',
        surl: 'http://localhost:8069/payment/payu/return',
        furl: 'http://localhost:8069/payment/payu/return',
        partner_webhook_success: 'http://localhost:8069/payment/payu/webhook',
        partner_webhook_failure: 'http://localhost:8069/payment/payu/webhook',
        enforce_paymethod: '',
        hash: 'b6e9a29242a5a09420e57a345b11109b78b9cdac727d9f1f172cbee9b0228647f527d12448d4dca0e794d5d71be4d5a7ba297da4cda376eafc3a189cba5aac4e',
      },
    });
  });

  test('uses the live API URL when the provider is live', () => {
    const values = buildPayuRenderingValues({
      baseUrl,
      keyId: 'key',
      reference: 'ref',
      amount: '10.00',
      partnerName: 'Norbert Buyer',
      salt,
      isLive: true,
    });
    expect(values.api_url).toBe('https://secure.payu.in/_payment');
  });

  test('maps the payment method code to the PayU paymethod', () => {
    const build = (paymentMethodCode: string) =>
      buildPayuRenderingValues({
        baseUrl,
        keyId: 'key',
        reference: 'ref',
        amount: '10.00',
        partnerName: 'Norbert Buyer',
        paymentMethodCode,
        salt,
      }).url_params.enforce_paymethod;
    expect(build('card')).toBe('creditcard | debitcard');
    expect(build('upi')).toBe('upi');
    expect(build('emi_india')).toBe('emi');
    expect(build('unknown')).toBe('');
  });

  test('missing email and phone become empty strings', () => {
    const values = buildPayuRenderingValues({
      baseUrl,
      keyId: 'key',
      reference: 'ref',
      amount: '10.00',
      partnerName: 'Norbert Buyer',
      partnerEmail: null,
      partnerPhone: null,
      salt,
    });
    expect(values.url_params.email).toBe('');
    expect(values.url_params.phone).toBe('');
  });

  test('splits the partner name on whitespace like split_partner_name', () => {
    const name = (partnerName: string) => {
      const params = buildPayuRenderingValues({
        baseUrl,
        keyId: 'key',
        reference: 'ref',
        amount: '10.00',
        partnerName,
        salt,
      }).url_params;
      return [params.firstname, params.lastname];
    };
    expect(name('Norbert Buyer')).toEqual(['Norbert', 'Buyer']);
    expect(name('Norbert')).toEqual(['Norbert', '']);
    expect(name('Jean de la Fontaine')).toEqual(['Jean de la', 'Fontaine']);
    expect(name('  Norbert   Buyer  ')).toEqual(['Norbert', 'Buyer']);
    expect(() => name('')).toThrow('cannot split an empty partner name');
  });
});

describe('extractPayuReference (_extract_reference, payment_transaction.py:53-57)', () => {
  test('returns the txnid of the payment data', () => {
    expect(extractPayuReference({ txnid: 'Test Transaction' })).toBe('Test Transaction');
  });

  test('returns null when the txnid is missing', () => {
    expect(extractPayuReference({})).toBeNull();
    expect(extractPayuReference({ txnid: null })).toBeNull();
  });
});

describe('extractPayuAmountData (_extract_amount_data, payment_transaction.py:59-67)', () => {
  test('returns the float amount and the transaction currency', () => {
    expect(extractPayuAmountData({ amount: 1111.11 }, 'EUR')).toEqual({
      amount: 1111.11,
      currency_code: 'EUR',
    });
    expect(extractPayuAmountData({ amount: '1111.11' }, 'INR')).toEqual({
      amount: 1111.11,
      currency_code: 'INR',
    });
  });

  test('rejects a missing or non-numeric amount like float()', () => {
    expect(() => extractPayuAmountData({}, 'EUR')).toThrow();
    expect(() => extractPayuAmountData({ amount: '' }, 'EUR')).toThrow();
    expect(() => extractPayuAmountData({ amount: 'abc' }, 'EUR')).toThrow();
  });
});

describe('mapPayuPaymentMethodCode (_get_pm_from_code with the response mapping)', () => {
  test('card responses collapse to card', () => {
    expect(mapPayuPaymentMethodCode('CC')).toBe('card');
    expect(mapPayuPaymentMethodCode('DC')).toBe('card');
  });

  test('PayU response codes map back to generic codes', () => {
    expect(mapPayuPaymentMethodCode('EMI')).toBe('emi_india');
    expect(mapPayuPaymentMethodCode('NB')).toBe('netbanking');
    expect(mapPayuPaymentMethodCode('BNPL')).toBe('paylater_india');
    expect(mapPayuPaymentMethodCode('UPI')).toBe('upi');
    expect(mapPayuPaymentMethodCode('CASH')).toBe('wallets_india');
  });

  test('an unmapped code is kept and a missing mode is null', () => {
    expect(mapPayuPaymentMethodCode('card')).toBe('card');
    expect(mapPayuPaymentMethodCode('OTHER')).toBe('OTHER');
    expect(mapPayuPaymentMethodCode(null)).toBeNull();
    expect(mapPayuPaymentMethodCode(undefined)).toBeNull();
    expect(mapPayuPaymentMethodCode('')).toBeNull();
  });
});

describe('applyPayuPaymentData (_apply_updates, payment_transaction.py:69-108)', () => {
  test('a success sets the provider reference and the done state', () => {
    expect(applyPayuPaymentData({ status: 'success', mihpayid: 'test_123', mode: 'CC' })).toEqual({
      state: 'done',
      provider_reference: 'test_123',
      payment_method_code: 'card',
    });
  });

  test('a failure is an error with the status and error_Message', () => {
    expect(
      applyPayuPaymentData({
        status: 'failure',
        mihpayid: 'test_123',
        error_Message: 'Card declined',
      }),
    ).toEqual({
      state: 'error',
      provider_reference: 'test_123',
      payment_method_code: null,
      error_code: 'failure',
      error_explanation: 'Card declined',
    });
  });

  test('a failure without error_Message has a null explanation', () => {
    const result = applyPayuPaymentData({ status: 'failure' });
    expect(result.state).toBe('error');
    if (result.state === 'error') {
      expect(result.error_code).toBe('failure');
      expect(result.error_explanation).toBeNull();
    }
  });

  test('a pending status is pending', () => {
    expect(applyPayuPaymentData({ status: 'pending' })).toEqual({
      state: 'pending',
      provider_reference: null,
      payment_method_code: null,
    });
  });

  test('an unknown status is reported with the status', () => {
    expect(applyPayuPaymentData({ status: 'weird', mihpayid: 'p' })).toEqual({
      state: 'unknown',
      provider_reference: 'p',
      payment_method_code: null,
      unknown_status: 'weird',
    });
  });

  test('the response mapping applies to the mode', () => {
    const result = applyPayuPaymentData({ status: 'success', mode: 'NB' });
    expect(result.payment_method_code).toBe('netbanking');
  });
});
