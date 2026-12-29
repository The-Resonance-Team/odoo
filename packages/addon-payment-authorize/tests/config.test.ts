import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_REQUEST_ROUTE,
  TRANSACTION_STATUS_MAPPING,
  WEBHOOK_EVENT_TYPE_MAPPING,
  WEBHOOK_ROUTE,
  resolvePaymentMethodCode,
  transactionStatusGroup,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/const.py

describe('constants', () => {
  test('routes match the controller routes', () => {
    expect(PAYMENT_REQUEST_ROUTE).toBe('/payment/authorize/payment');
    expect(WEBHOOK_ROUTE).toBe('/payment/authorize/webhook');
  });

  test('the default primary payment methods are ACH and card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['ach_direct_debit', 'card']);
  });

  test('the payment method mapping is Odoo code to Authorize code', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      ach_direct_debit: 'echeck',
      amex: 'americanexpress',
      card: 'creditcard',
      diners: 'dinersclub',
    });
  });

  test('the handled webhook events are the mapping keys', () => {
    expect(HANDLED_WEBHOOK_EVENTS.size).toBe(6);
    expect(HANDLED_WEBHOOK_EVENTS.has('net.authorize.payment.authcapture.created')).toBe(true);
    expect(HANDLED_WEBHOOK_EVENTS.has('net.authorize.payment.unknown.created')).toBe(false);
  });
});

describe('transactionStatusGroup', () => {
  test('maps every grouped status', () => {
    expect(transactionStatusGroup('authorizedPendingCapture')).toBe('authorized');
    expect(transactionStatusGroup('capturedPendingSettlement')).toBe('authorized');
    expect(transactionStatusGroup('settledSuccessfully')).toBe('captured');
    expect(transactionStatusGroup('voided')).toBe('voided');
    expect(transactionStatusGroup('refundPendingSettlement')).toBe('refunded');
    expect(transactionStatusGroup('refundSettledSuccessfully')).toBe('refunded');
  });

  test('an unknown or missing status has no group', () => {
    expect(transactionStatusGroup('declined')).toBeNull();
    expect(transactionStatusGroup(null)).toBeNull();
    expect(transactionStatusGroup(undefined)).toBeNull();
  });

  test('the mapping keeps the Odoo groups', () => {
    expect(Object.keys(TRANSACTION_STATUS_MAPPING)).toEqual([
      'authorized',
      'captured',
      'voided',
      'refunded',
    ]);
  });
});

describe('resolvePaymentMethodCode', () => {
  test('inverts the Authorize code to the Odoo code', () => {
    expect(resolvePaymentMethodCode('creditcard')).toBe('card');
    expect(resolvePaymentMethodCode('echeck')).toBe('ach_direct_debit');
    expect(resolvePaymentMethodCode('americanexpress')).toBe('amex');
    expect(resolvePaymentMethodCode('dinersclub')).toBe('diners');
  });

  test('lower-cases the provider code like Odoo', () => {
    expect(resolvePaymentMethodCode('CREDITCARD')).toBe('card');
  });

  test('an unmapped code is kept, an empty code means no method', () => {
    expect(resolvePaymentMethodCode('visa')).toBe('visa');
    expect(resolvePaymentMethodCode('')).toBeNull();
    expect(resolvePaymentMethodCode(null)).toBeNull();
  });

  test('accepts a caller-provided mapping', () => {
    expect(resolvePaymentMethodCode('paypal', { paypal: 'pp' })).toBe('paypal');
    expect(resolvePaymentMethodCode('pp', { paypal: 'pp' })).toBe('paypal');
  });
});

describe('webhook event mapping', () => {
  test('maps the event types to Odoo transaction types', () => {
    expect(WEBHOOK_EVENT_TYPE_MAPPING['net.authorize.payment.authcapture.created']).toBe(
      'auth_capture',
    );
    expect(WEBHOOK_EVENT_TYPE_MAPPING['net.authorize.payment.authorization.created']).toBe(
      'auth_only',
    );
    expect(WEBHOOK_EVENT_TYPE_MAPPING['net.authorize.payment.refund.created']).toBe('refund');
    expect(WEBHOOK_EVENT_TYPE_MAPPING['net.authorize.payment.void.created']).toBe('void');
  });
});
