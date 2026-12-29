import { describe, expect, test } from 'bun:test';

import {
  DPOPAY_DEFAULT_TIMEOUT_SECONDS,
  DPOPAY_PAYMENT_MODES,
  DPOPAY_PROVIDER,
  buildDpopayHeaders,
  buildDpopayPaymentUrl,
  buildDpopayRequestPayload,
  buildDpopayTokenUrl,
  extractDpopayErrorMessage,
  getDpopayBaseUrl,
  getDpopayErrorCode,
  getDpopayTransactionType,
  isValidDpopayEndpoint,
  resolveDpopayAccessToken,
  shouldRefreshDpopayToken,
} from '../index';

describe('pos_dpopay payment method (Odoo 20 pos_dpopay)', () => {
  test('exposes provider and payment modes', () => {
    expect(DPOPAY_PROVIDER).toBe('dpopay');
    expect(DPOPAY_PAYMENT_MODES).toEqual(['card', 'momo']);
    expect(DPOPAY_DEFAULT_TIMEOUT_SECONDS).toBe(60);
  });

  // Odoo 20 test: test_send_dpopay_request_sets_transaction_type
  test('selects transaction type by payment mode', () => {
    expect(getDpopayTransactionType('card')).toBe('pushPaymentSale');
    expect(getDpopayTransactionType('momo')).toBe('pushPaymentDpoMomoSale');
  });

  test('builds base URLs for production/test and token/payment endpoints', () => {
    const prod = { testMode: false, tid: 'T1', mid: 'M1' };
    const testConfig = { testMode: true, tid: 'T1', mid: 'M1' };

    expect(getDpopayBaseUrl(prod)).toBe(
      'https://api.network.global/ngenius-webapi/payments/push/v1/tid:T1/mid:M1',
    );
    expect(getDpopayBaseUrl(testConfig)).toBe(
      'https://api-dev.network.global/ngenius-webapi/payments/push/v1/tid:T1/mid:M1',
    );
    expect(getDpopayBaseUrl(prod, { isToken: true })).toBe('https://api.network.global/v1');
    expect(getDpopayBaseUrl(testConfig, { isToken: true })).toBe(
      'https://api-dev.network.global/v1',
    );
  });

  test('builds token and payment endpoint URLs', () => {
    const cfg = { testMode: false, tid: 'TERM', mid: 'MERCH' };
    expect(buildDpopayTokenUrl(cfg)).toBe('https://api.network.global/v1/tokenkc/generate');
    expect(buildDpopayPaymentUrl(cfg, 'get-status')).toBe(
      'https://api.network.global/ngenius-webapi/payments/push/v1/tid:TERM/mid:MERCH/get-status',
    );
  });

  test('builds DPO Pay headers with bearer token and Chain-ID', () => {
    expect(buildDpopayHeaders({ chainId: 'DPO-DTM-Testing' }, 'abc123')).toEqual({
      Authorization: 'Bearer abc123',
      'Chain-ID': 'DPO-DTM-Testing',
    });
  });

  test('validates supported endpoints', () => {
    expect(isValidDpopayEndpoint('start-transaction')).toBe(true);
    expect(isValidDpopayEndpoint('get-result')).toBe(true);
    expect(isValidDpopayEndpoint('get-status')).toBe(true);
    expect(isValidDpopayEndpoint('cancel-transaction')).toBe(true);
    expect(isValidDpopayEndpoint('nope')).toBe(false);
  });

  test('enriches start-transaction payload with transaction type only for that endpoint', () => {
    expect(buildDpopayRequestPayload({ amount: 100 }, 'start-transaction', 'card')).toEqual({
      amount: 100,
      transactionType: 'pushPaymentSale',
    });
    expect(buildDpopayRequestPayload({ amount: 100 }, 'start-transaction', 'momo')).toEqual({
      amount: 100,
      transactionType: 'pushPaymentDpoMomoSale',
    });
    expect(buildDpopayRequestPayload({ sourceId: 'x' }, 'get-status', 'momo')).toEqual({
      sourceId: 'x',
    });
  });

  test('refreshes token only for 401 with expired/invalid token codes', () => {
    expect(shouldRefreshDpopayToken(401, { resultCode: '999912' })).toBe(true);
    expect(shouldRefreshDpopayToken(401, { resultCode: '999913' })).toBe(true);
    expect(shouldRefreshDpopayToken(401, { error_code: '999912' })).toBe(true);
    expect(shouldRefreshDpopayToken(400, { resultCode: '999912' })).toBe(false);
    expect(shouldRefreshDpopayToken(401, { resultCode: '0' })).toBe(false);
    expect(shouldRefreshDpopayToken(401, null)).toBe(false);
  });

  test('extracts DPO Pay error code from known fields', () => {
    expect(getDpopayErrorCode({ error_code: '999912' })).toBe('999912');
    expect(getDpopayErrorCode({ errorCode: 403 })).toBe('403');
    expect(getDpopayErrorCode({ resultCode: '0' })).toBe('0');
    expect(getDpopayErrorCode({})).toBeUndefined();
  });

  test('maps known HTTP error responses to user-facing messages', () => {
    expect(
      extractDpopayErrorMessage({ errorCode: '403', errorMessage: 'Terminal not ready' }),
    ).toBe(
      'Terminal not ready. Please ensure the device is online and confirm that the Merchant ID (MID) and Terminal ID (TID) are correct.',
    );
    expect(
      extractDpopayErrorMessage({ resultCode: '999911', resultDescription: 'bad chain' }),
    ).toBe('Invalid Chain ID. Please verify the configuration. bad chain');
    expect(extractDpopayErrorMessage({ error_description: 'denied' })).toBe('denied');
    expect(extractDpopayErrorMessage({ something: 'else' })).toBe('{"something":"else"}');
  });

  test('resolves access token or returns the Odoo error message', () => {
    expect(resolveDpopayAccessToken({ access_token: 'tok' })).toEqual({
      ok: true,
      accessToken: 'tok',
    });
    expect(resolveDpopayAccessToken({})).toEqual({
      ok: false,
      error: 'Unable to retrieve DPO Pay bearer token: check Client ID and Client Secret.',
    });
  });
});
