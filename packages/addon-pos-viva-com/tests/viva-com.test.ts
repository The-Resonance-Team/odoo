import { describe, expect, test } from 'bun:test';

import {
  VIVA_COM_PROVIDER,
  VIVA_COM_REQUIRED_CREDENTIALS,
  VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT,
  computeVivaComWebhookEndpoint,
  getVivaComApiEndpoint,
  getVivaComBearerTokenEndpoint,
  getVivaComEndpoints,
  getVivaComTransactionEndpoint,
  hasVivaComCredentials,
  parseMerchantTrns,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_viva_com/ (pinned ref 67611077d3ee).

describe('constants and endpoints (pos_payment_method.py:35-49)', () => {
  test('provider and required credentials match the addon', () => {
    expect(VIVA_COM_PROVIDER).toBe('viva_com');
    expect(VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT).toBe(1796);
    expect(VIVA_COM_REQUIRED_CREDENTIALS).toEqual([
      'viva_com_merchant_id',
      'viva_com_api_key',
      'viva_com_client_id',
      'viva_com_client_secret',
      'viva_com_terminal_id',
    ]);
  });

  test('test mode selects demo endpoints', () => {
    expect(getVivaComEndpoints(true)).toEqual({
      account: 'https://demo-accounts.vivapayments.com',
      api: 'https://demo-api.vivapayments.com',
      webhook: 'https://demo.vivapayments.com',
    });
  });

  test('production mode selects live endpoints', () => {
    expect(getVivaComEndpoints(false)).toEqual({
      account: 'https://accounts.vivapayments.com',
      api: 'https://api.vivapayments.com',
      webhook: 'https://www.vivapayments.com',
    });
  });

  test('endpoint builders use the mode-specific base URL', () => {
    expect(getVivaComBearerTokenEndpoint(true)).toBe(
      'https://demo-accounts.vivapayments.com/connect/token',
    );
    expect(getVivaComApiEndpoint(false, 'transactions:sale')).toBe(
      'https://api.vivapayments.com/ecr/v1/transactions:sale',
    );
    expect(getVivaComTransactionEndpoint(true, 'tx-1')).toBe(
      'https://demo.vivapayments.com/api/transactions/tx-1',
    );
  });
});

describe('webhook endpoint and credentials (pos_payment_method.py:51-57,283-297)', () => {
  test('webhook endpoint includes company id and verification key', () => {
    expect(
      computeVivaComWebhookEndpoint({
        webBaseUrl: 'https://shop.example.com',
        companyId: 7,
        verificationKey: 'abc123',
      }),
    ).toBe('https://shop.example.com/pos_viva_com/notification?company_id=7&token=abc123');
  });

  test('missing verification key is rendered as an empty token', () => {
    expect(
      computeVivaComWebhookEndpoint({
        webBaseUrl: 'https://shop.example.com',
        companyId: 7,
        verificationKey: null,
      }),
    ).toBe('https://shop.example.com/pos_viva_com/notification?company_id=7&token=');
  });

  test('credential check requires all Viva.com fields', () => {
    expect(
      hasVivaComCredentials({
        viva_com_merchant_id: 'm',
        viva_com_api_key: 'k',
        viva_com_client_id: 'id',
        viva_com_client_secret: 'secret',
        viva_com_terminal_id: 'tid',
      }),
    ).toBe(true);
    expect(
      hasVivaComCredentials({
        viva_com_merchant_id: 'm',
        viva_com_api_key: 'k',
        viva_com_client_id: 'id',
        viva_com_client_secret: '',
        viva_com_terminal_id: 'tid',
      }),
    ).toBe(false);
  });
});

describe('MerchantTrns parsing (pos_payment_method.py:149-156, pos_payment.py:29-31)', () => {
  test('splits session and pos session ids', () => {
    expect(parseMerchantTrns('session-1/42')).toEqual({
      sessionId: 'session-1',
      posSessionId: '42',
    });
  });

  test('keeps a session id when no pos session suffix exists', () => {
    expect(parseMerchantTrns('session-1')).toEqual({ sessionId: 'session-1', posSessionId: null });
    expect(parseMerchantTrns('')).toBeNull();
    expect(parseMerchantTrns(null)).toBeNull();
  });
});
