import { describe, expect, test } from 'bun:test';

import {
  extractAmountData,
  extractReference,
  extractTokenValues,
  isAuthorizationPending,
  mapPaymentMethodCode,
  paymentMethodType,
  paymentStatusCategory,
  planApplyUpdates,
} from '../index';
import { verificationData } from './fixtures';

// Odoo 20 source: odoo-old/addons/payment_flutterwave/models/payment_transaction.py.
describe('planApplyUpdates', () => {
  test('a successful payment data confirms the transaction', () => {
    // test_apply_updates_confirms_transaction
    const plan = planApplyUpdates(verificationData);
    expect(plan.state).toBe('done');
    expect(plan.providerReference).toBe('123456789');
    expect(plan.unknownStatus).toBeNull();
    expect(plan.errorMessage).toBeNull();
  });

  test('a pending status keeps the authorization URL as provider reference', () => {
    const plan = planApplyUpdates({
      id: 42,
      status: 'pending',
      meta: { authorization: { redirect: 'https://auth.flutterwave.com/x' } },
    });
    expect(plan.state).toBe('pending');
    expect(plan.authorizationUrl).toBe('https://auth.flutterwave.com/x');
    expect(plan.providerReference).toBe('https://auth.flutterwave.com/x');
  });

  test('a pending status without authorization URL keeps the id', () => {
    const plan = planApplyUpdates({ id: '7', status: 'pending auth' });
    expect(plan.state).toBe('pending');
    expect(plan.providerReference).toBe('7');
    expect(plan.authorizationUrl).toBeNull();
  });

  test('cancelled and failed statuses map to canceled and error', () => {
    expect(planApplyUpdates({ id: '1', status: 'cancelled' }).state).toBe('canceled');
    const failed = planApplyUpdates({ id: '1', status: 'failed' });
    expect(failed.state).toBe('error');
    expect(failed.errorMessage).toBe('');
  });

  test('an unknown status is an error carrying the status', () => {
    const plan = planApplyUpdates({ id: '1', status: 'Weird' });
    expect(plan.state).toBe('error');
    expect(plan.unknownStatus).toBe('weird');
    expect(plan.errorMessage).toBe('Unknown payment status: weird');
  });

  test('a card payment type is refined by the card type', () => {
    const plan = planApplyUpdates({
      id: '1',
      status: 'successful',
      payment_type: 'card',
      card: { type: 'VISA' },
    });
    expect(plan.paymentMethodCode).toBe('visa');
  });

  test('a bank transfer payment type is mapped to the API code', () => {
    const plan = planApplyUpdates({ id: '1', status: 'successful', payment_type: 'bank_transfer' });
    expect(plan.paymentMethodCode).toBe('banktransfer');
  });

  test('a card payment without a card type raises like the Python attribute access', () => {
    expect(() => planApplyUpdates({ id: '1', status: 'successful', payment_type: 'card' })).toThrow(
      TypeError,
    );
  });

  test('a missing id or status raises', () => {
    expect(() => planApplyUpdates({ status: 'successful' })).toThrow("KeyError: 'id'");
    expect(() => planApplyUpdates({ id: '1' })).toThrow("KeyError: 'status'");
  });
});

describe('payment status and method mappings', () => {
  test('statuses are matched case-insensitively in mapping order', () => {
    expect(paymentStatusCategory('SUCCESSFUL')).toBe('done');
    expect(paymentStatusCategory('pending auth')).toBe('pending');
    expect(paymentStatusCategory('unknown')).toBeNull();
  });

  test('generic codes are renamed only when mapped', () => {
    expect(mapPaymentMethodCode('bank_transfer')).toBe('banktransfer');
    expect(mapPaymentMethodCode('card')).toBe('card');
  });

  test('the payment type falls back to the raw value', () => {
    expect(paymentMethodType({})).toBe('');
    expect(paymentMethodType({ payment_type: 'mobile_money' })).toBe('mobile_money');
    expect(paymentMethodType({ payment_type: 'card', card: { type: 'MasterCard' } })).toBe(
      'mastercard',
    );
  });
});

describe('extractReference', () => {
  test('Flutterwave uses tx_ref, then txRef', () => {
    expect(extractReference('flutterwave', { tx_ref: 'tx-1' })).toBe('tx-1');
    expect(extractReference('flutterwave', { txRef: 'tx-2' })).toBe('tx-2');
    expect(extractReference('flutterwave', { tx_ref: '', txRef: 'tx-2' })).toBe('tx-2');
    expect(extractReference('flutterwave', {})).toBeUndefined();
  });

  test('another provider uses the base reference key', () => {
    expect(extractReference('stripe', { reference: 'tx-3', tx_ref: 'tx-1' })).toBe('tx-3');
  });
});

describe('extractAmountData', () => {
  test('the amount is converted to a float and the currency kept', () => {
    expect(extractAmountData({ amount: '100.5', currency: 'USD' })).toEqual({
      amount: 100.5,
      currencyCode: 'USD',
    });
    expect(extractAmountData({ amount: 12 })).toEqual({ amount: 12, currencyCode: null });
  });

  test('a missing or non-numeric amount raises like float()', () => {
    expect(() => extractAmountData({})).toThrow(TypeError);
    expect(() => extractAmountData({ amount: '' })).toThrow();
    expect(() => extractAmountData({ amount: 'abc' })).toThrow();
  });
});

describe('extractTokenValues', () => {
  test('a card token maps the token fields', () => {
    // test_extract_token_values_maps_fields_correctly
    expect(extractTokenValues(verificationData)).toEqual({
      paymentDetails: '2950',
      providerRef: 'flw-t1nf-f9b3bf384cd30d6fca42b6df9d27bd2f-m03k',
      flutterwaveCustomerEmail: 'user@example.com',
    });
  });

  test('no card token yields no values', () => {
    expect(extractTokenValues({ card: { last_4digits: '0000' } })).toEqual({});
    expect(extractTokenValues({})).toEqual({});
  });

  test('a token without the other required keys raises', () => {
    expect(() => extractTokenValues({ card: { token: 't' } })).toThrow("KeyError: 'last_4digits'");
    expect(() => extractTokenValues({ card: { token: 't', last_4digits: '1' } })).toThrow(
      "KeyError: 'email'",
    );
  });
});

describe('isAuthorizationPending', () => {
  const pending = {
    providerCode: 'flutterwave',
    operation: 'online_token',
    state: 'pending',
    providerReference: 'https://auth.flutterwave.com/x',
  };

  test('a pending Flutterwave token transaction with an https reference matches', () => {
    expect(isAuthorizationPending(pending)).toBe(true);
    expect(isAuthorizationPending({ ...pending, providerReference: 'HTTPS://x' })).toBe(true);
  });

  test('each domain condition must hold', () => {
    expect(isAuthorizationPending({ ...pending, providerCode: 'stripe' })).toBe(false);
    expect(isAuthorizationPending({ ...pending, operation: 'online_redirect' })).toBe(false);
    expect(isAuthorizationPending({ ...pending, state: 'done' })).toBe(false);
    expect(isAuthorizationPending({ ...pending, providerReference: 'flw-1' })).toBe(false);
    expect(isAuthorizationPending({ ...pending, providerReference: null })).toBe(false);
  });
});
