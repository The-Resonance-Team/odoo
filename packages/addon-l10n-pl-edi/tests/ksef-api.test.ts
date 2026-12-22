import { describe, expect, test } from 'bun:test';

import {
  KSEF_SESSION_FORM_CODE,
  findInvoiceInSession,
  httpStatusDecision,
  invoiceHashBase64,
  ksefApiHeaders,
  ksefApiUrl,
  ksefContinuationHeaders,
  ksefEndpoint,
  ksefInvoicePayload,
  requestErrorKind,
  type KsefInvoiceStatusPage,
} from '@odoo/addon-l10n-pl-edi';

// ksef_api_service.py:34-88, 206-235, 272-305; test_l10n_pl_edi.py:1285-1380.

describe('KSeF API addresses and headers (ksef_api_service.py:34-45)', () => {
  test('only prod mode uses the production host', () => {
    expect(ksefApiUrl('prod')).toBe('https://api.ksef.mf.gov.pl/v2');
    expect(ksefApiUrl('test')).toBe('https://api-test.ksef.mf.gov.pl/v2');
    expect(ksefApiUrl('anything')).toBe('https://api-test.ksef.mf.gov.pl/v2');
    expect(ksefEndpoint('test', '/sessions/online')).toBe(
      'https://api-test.ksef.mf.gov.pl/v2/sessions/online',
    );
    expect(ksefEndpoint('prod', 'sessions/SESSION-REF/invoices')).toBe(
      'https://api.ksef.mf.gov.pl/v2/sessions/SESSION-REF/invoices',
    );
  });

  test('the authorization header is a bearer token', () => {
    expect(ksefApiHeaders('TOKEN')).toEqual({
      Authorization: 'Bearer TOKEN',
      'Content-Type': 'application/json',
    });
  });

  test('the continuation header is only sent with a token', () => {
    expect(ksefContinuationHeaders('NEXT')).toEqual({ 'x-continuation-token': 'NEXT' });
    expect(ksefContinuationHeaders(null)).toEqual({});
  });
});

describe('request error typing (ksef_api_service.py:47-88, test:1285-1315)', () => {
  test('timeout, connection error, 5xx and other answers map to their kinds', () => {
    expect(requestErrorKind({ isTimeout: true, isConnectionError: false })).toBe('timeout');
    expect(requestErrorKind({ isTimeout: false, isConnectionError: true })).toBe('unavailable');
    expect(requestErrorKind({ isTimeout: false, isConnectionError: false, statusCode: 503 })).toBe(
      'unavailable',
    );
    expect(requestErrorKind({ isTimeout: false, isConnectionError: false, statusCode: 400 })).toBe(
      'user',
    );
    expect(requestErrorKind({ isTimeout: false, isConnectionError: false })).toBe('user');
  });

  test('the status branches retry 401, type 429 and fail the rest', () => {
    expect(httpStatusDecision(200)).toEqual({ kind: 'ok' });
    expect(httpStatusDecision(401)).toEqual({ kind: 'retry-auth' });
    expect(httpStatusDecision(429, '30')).toEqual({ kind: 'rate-limit', retryAfter: 30 });
    expect(httpStatusDecision(429)).toEqual({ kind: 'rate-limit', retryAfter: null });
    expect(httpStatusDecision(400)).toEqual({ kind: 'error' });
    expect(httpStatusDecision(503)).toEqual({ kind: 'error' });
  });
});

describe('invoice hashing and payload (ksef_api_service.py:206-235, 288-289)', () => {
  test('the hash is standard base64 SHA-256', () => {
    // sha256('abc') = ba7816bf...15ad
    expect(invoiceHashBase64('abc')).toBe('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
    expect(invoiceHashBase64(new TextEncoder().encode('abc'))).toBe(invoiceHashBase64('abc'));
  });

  test('the session form code', () => {
    expect(KSEF_SESSION_FORM_CODE).toEqual({
      systemCode: 'FA (3)',
      schemaVersion: '1-0E',
      value: 'FA',
    });
  });

  test('offlineMode is only present when true (test:1230-1245)', () => {
    const base = {
      invoiceHash: 'H',
      invoiceSize: 10,
      encryptedInvoiceHash: 'EH',
      encryptedInvoiceSize: 16,
      encryptedInvoiceContent: 'EC',
    };
    const online = ksefInvoicePayload(base);
    const offline = ksefInvoicePayload({ ...base, offlineMode: true });
    expect('offlineMode' in online).toBe(false);
    expect(offline.offlineMode).toBe(true);
    expect(online).toEqual({
      invoiceHash: 'H',
      invoiceSize: 10,
      encryptedInvoiceHash: 'EH',
      encryptedInvoiceSize: 16,
      encryptedInvoiceContent: 'EC',
    });
  });
});

describe('find_invoice_in_session (ksef_api_service.py:291-305)', () => {
  test('it pages with the continuation token until the hash matches (test:1373-1387)', () => {
    const pages: KsefInvoiceStatusPage[] = [
      { invoices: [{ invoiceHash: 'OTHER' }], continuationToken: 'NEXT' },
      { invoices: [{ invoiceHash: 'EXPECTED', status: { code: 200 } }] },
    ];
    const calls: { pageSize: number; token: string | null }[] = [];
    const found = findInvoiceInSession('EXPECTED', (pageSize, token) => {
      calls.push({ pageSize, token });
      return pages[calls.length - 1];
    });
    expect(found).toEqual({ invoiceHash: 'EXPECTED', status: { code: 200 } });
    expect(calls).toEqual([
      { pageSize: 1000, token: null },
      { pageSize: 1000, token: 'NEXT' },
    ]);
  });

  test('it stops at the matching page (test:1391-1404)', () => {
    let calls = 0;
    const found = findInvoiceInSession('EXPECTED', () => {
      calls += 1;
      return {
        invoices: [{ invoiceHash: 'EXPECTED', status: { code: 200 } }],
        continuationToken: 'NEXT',
      };
    });
    expect(found).toEqual({ invoiceHash: 'EXPECTED', status: { code: 200 } });
    expect(calls).toBe(1);
  });

  test('no match and no continuation is null', () => {
    expect(
      findInvoiceInSession('MISSING', () => ({ invoices: [{ invoiceHash: 'A' }] })),
    ).toBeNull();
    expect(findInvoiceInSession('MISSING', () => ({}))).toBeNull();
  });
});
