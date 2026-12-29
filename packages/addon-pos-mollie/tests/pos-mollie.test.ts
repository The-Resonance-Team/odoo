// Odoo 20 source: odoo-old/addons/pos_mollie/
// - models/pos_payment_method.py (request payloads, access, provider/actions)
// - controllers/webhook.py (webhook notification)
// - static/src/payment_mollie.js (status handling, refund matching, errors)
// - tests/test_mollie_payment_method.py (request shape evidence)
// - static/tests/unit/payment_mollie.test.js (status flow evidence)
import { describe, expect, test } from 'bun:test';

import {
  MOLLIE_DEFAULT_LOCALE,
  MOLLIE_PROVIDER_CODE,
  MOLLIE_SELF_ORDER_ACTIONS,
  MOLLIE_SUPPORTED_LOCALES,
  MOLLIE_WEBHOOK_EXPIRATION_HOURS,
  MOLLIE_WEBHOOK_ROUTE,
  MOLLIE_WEBHOOK_SIGNATURE,
  appendMollieSelfOrderActions,
  appendMollieTerminalProvider,
  buildMollieDescription,
  buildMolliePaymentRequest,
  buildMollieRefundRequest,
  buildMollieWebhookPayloadToSign,
  buildMollieWebhookUrl,
  canAccessMolliePayment,
  formatMollieAmount,
  hasMollieApiKey,
  resolveMollieLocale,
} from '../index';

describe('constants and selection helpers (pos_payment_method.py)', () => {
  test('exposes Mollie provider code and webhook/signature metadata', () => {
    expect(MOLLIE_PROVIDER_CODE).toBe('mollie');
    expect(MOLLIE_WEBHOOK_ROUTE).toBe('/pos_mollie/webhook');
    expect(MOLLIE_WEBHOOK_SIGNATURE).toEqual({
      scope: 'pos_mollie',
      expirationHours: 27,
    });
    expect(MOLLIE_WEBHOOK_EXPIRATION_HOURS).toBe(27);
  });

  test('appends the mollie terminal provider selection', () => {
    expect(appendMollieTerminalProvider(['adyen'])).toEqual(['adyen', 'mollie']);
    expect(appendMollieTerminalProvider([])).toEqual(['mollie']);
  });

  test('appends mollie self-order actions', () => {
    expect(appendMollieSelfOrderActions(['other'])).toEqual([
      'other',
      'mollie_create_payment',
      'mollie_create_refund',
      'mollie_cancel_payment',
      'mollie_get_payment',
    ]);
    expect(MOLLIE_SELF_ORDER_ACTIONS).toHaveLength(4);
  });

  test('access is allowed for superuser or POS user group', () => {
    expect(canAccessMolliePayment({ isSuperuser: true, hasPosUserGroup: false })).toBe(true);
    expect(canAccessMolliePayment({ isSuperuser: false, hasPosUserGroup: true })).toBe(true);
    expect(canAccessMolliePayment({ isSuperuser: false, hasPosUserGroup: false })).toBe(false);
  });

  test('API key is required before creating a payment', () => {
    expect(hasMollieApiKey('mockApiKey')).toBe(true);
    expect(hasMollieApiKey('')).toBe(false);
    expect(hasMollieApiKey(null)).toBe(false);
    expect(hasMollieApiKey(undefined)).toBe(false);
  });
});

describe('locale and amount formatting (pos_payment_method.py, payment_mollie const)', () => {
  test('uses the user locale when supported, else falls back to en_US', () => {
    expect(resolveMollieLocale('fr_BE')).toBe('fr_BE');
    expect(resolveMollieLocale('en_US')).toBe('en_US');
    expect(resolveMollieLocale('xx_XX')).toBe(MOLLIE_DEFAULT_LOCALE);
    expect(resolveMollieLocale(null)).toBe('en_US');
    expect(resolveMollieLocale(undefined)).toBe('en_US');
  });

  test('ships the Mollie supported locale list from payment_mollie', () => {
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('en_US');
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('nl_NL');
    expect(MOLLIE_SUPPORTED_LOCALES).toContain('lt_LT');
    expect(MOLLIE_SUPPORTED_LOCALES).toHaveLength(21);
  });

  test('formats amounts with the currency decimal places', () => {
    expect(formatMollieAmount(5, 2)).toBe('5.00');
    expect(formatMollieAmount(5.1, 2)).toBe('5.10');
    expect(formatMollieAmount(1234.5, 3)).toBe('1234.500');
    expect(formatMollieAmount(0, 0)).toBe('0');
  });
});

describe('payment/refund request payloads (pos_payment_method.py + Odoo test)', () => {
  test('builds the create-payment payload like Odoo', () => {
    // Mirrors test_mollie_payment_method.py::test_payment
    const payload = buildMolliePaymentRequest({
      amount: 5,
      currencyName: 'USD',
      decimalPlaces: 2,
      paymentUuid: 'uuid',
      posSessionId: 1,
      locale: 'en_US',
      baseUrl: 'https://pos.example.com',
      webhookPayload: 'signed',
      terminalId: 'MOLLIE123',
    });

    expect(payload.amount).toEqual({ currency: 'USD', value: '5.00' });
    expect(payload.description).toBe('pos_session_id=1,payment_uuid=uuid');
    expect(payload.method).toBe('pointofsale');
    expect(payload.terminalId).toBe('MOLLIE123');
    expect(payload.redirectUrl).toBe('https://pos.example.com');
    expect(payload.locale).toBe('en_US');
    expect(payload.webhookUrl).toBe('https://pos.example.com/pos_mollie/webhook?payload=signed');
  });

  test('falls back locale and builds signed-payload object', () => {
    const request = buildMolliePaymentRequest({
      amount: 10,
      currencyName: 'EUR',
      decimalPlaces: 2,
      paymentUuid: 'u-1',
      posSessionId: 99,
      locale: 'pt_BR',
      baseUrl: 'https://shop.example',
      webhookPayload: 'abc',
      terminalId: 'TERM-1',
    });
    expect(request.locale).toBe('en_US');
    expect(request.redirectUrl).toBe('https://shop.example');

    expect(
      buildMollieWebhookPayloadToSign({
        paymentUuid: 'u-1',
        paymentMethodId: 7,
        posSessionId: 99,
      }),
    ).toEqual({
      payment_uuid: 'u-1',
      payment_method_id: 7,
      pos_session_id: 99,
    });
  });

  test('builds the refund payload like Odoo', () => {
    // Mirrors test_mollie_payment_method.py::test_refund
    const payload = buildMollieRefundRequest({
      originalPaymentId: 'test',
      amount: 5,
      currencyName: 'USD',
      decimalPlaces: 2,
      paymentUuid: 'uuid',
      posSessionId: 1,
    });

    expect(payload).toEqual({
      amount: { currency: 'USD', value: '5.00' },
      description: 'pos_session_id=1,payment_uuid=uuid',
    });
  });

  test('description and webhook url helpers are stable', () => {
    expect(buildMollieDescription({ posSessionId: 1, paymentUuid: 'uuid' })).toBe(
      'pos_session_id=1,payment_uuid=uuid',
    );
    expect(buildMollieWebhookUrl('https://base', 'p+s=/=')).toBe(
      'https://base/pos_mollie/webhook?payload=p%2Bs%3D%2F%3D',
    );
  });
});
