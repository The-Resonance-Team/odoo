import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  calculateSignature,
  formatDateRfc1123,
  getApiUrl,
  getDefaultPaymentMethodCodes,
  getFeatureSupport,
  parseResponseError,
} from '@odoo/addon-payment-worldline';

const DATE = new Date('2026-12-25T01:07:00Z');
const DATE_HEADER = 'Fri, 25 Dec 2026 01:07:00 GMT';

// Expected HMAC values were computed independently with
// openssl dgst -sha256 -hmac dummy -binary | openssl base64 -A.

describe('_worldline_get_api_url (payment_provider.py)', () => {
  test('a live provider uses the production host', () => {
    expect(getApiUrl(true)).toBe('https://payment.direct.worldline-solutions.com');
  });

  test('a test provider uses the preproduction host', () => {
    expect(getApiUrl(false)).toBe('https://payment.preprod.direct.worldline-solutions.com');
  });
});

describe('wsgiref.handlers.format_date_time', () => {
  test('formats the date as RFC 1123 GMT', () => {
    expect(formatDateRfc1123(DATE)).toBe(DATE_HEADER);
  });

  test('pads single-digit fields', () => {
    expect(formatDateRfc1123(new Date('2026-01-05T04:03:02Z'))).toBe(
      'Mon, 05 Jan 2026 04:03:02 GMT',
    );
  });
});

describe('_worldline_calculate_signature (payment_provider.py)', () => {
  test('signs method, content type, date, idempotency header and endpoint in order', () => {
    expect(
      calculateSignature({
        method: 'POST',
        endpoint: 'hostedcheckouts',
        contentType: 'application/json; charset=utf-8',
        date: DATE,
        pspid: 'dummy',
        apiSecret: 'dummy',
        idempotencyKey: 'abc',
      }),
    ).toBe('RaxRrTMac7CXEQvwmlarY2Dgv/DSdrhPWgDkF1PRoYQ=');
  });

  test('omits the idempotency line when no key is given', () => {
    expect(
      calculateSignature({
        method: 'GET',
        endpoint: 'hostedcheckouts/123',
        contentType: '',
        date: DATE,
        pspid: 'dummy',
        apiSecret: 'dummy',
      }),
    ).toBe('Uzn/nH+uO6OH+dShiDkb8CWMXAtzi8A6ln3Rq3I5CTc=');
  });
});

describe('_build_request_headers (payment_provider.py)', () => {
  test('a POST sets the JSON content type and the idempotency header', () => {
    expect(
      buildRequestHeaders({
        method: 'POST',
        endpoint: 'hostedcheckouts',
        date: DATE,
        pspid: 'dummy',
        apiKey: 'my-key',
        apiSecret: 'dummy',
        idempotencyKey: 'abc',
      }),
    ).toEqual({
      Authorization: 'GCS v1HMAC:my-key:RaxRrTMac7CXEQvwmlarY2Dgv/DSdrhPWgDkF1PRoYQ=',
      Date: DATE_HEADER,
      'Content-Type': 'application/json; charset=utf-8',
      'X-GCS-Idempotence-Key': 'abc',
    });
  });

  test('a GET has an empty content type and no idempotency header', () => {
    // The idempotency key is still part of the signing string on a GET; only
    // the X-GCS-Idempotence-Key header is POST-only (payment_provider.py).
    expect(
      buildRequestHeaders({
        method: 'GET',
        endpoint: 'hostedcheckouts/123',
        date: DATE,
        pspid: 'dummy',
        apiKey: 'my-key',
        apiSecret: 'dummy',
        idempotencyKey: 'abc',
      }),
    ).toEqual({
      Authorization: 'GCS v1HMAC:my-key:aEXkfOOIe/I9C2f3I/Vl82qMCwtM0rq4fAUkLtzbIts=',
      Date: DATE_HEADER,
      'Content-Type': '',
    });
  });

  test('a GET without an idempotency key signs only method, date and endpoint', () => {
    expect(
      buildRequestHeaders({
        method: 'GET',
        endpoint: 'hostedcheckouts/123',
        date: DATE,
        pspid: 'dummy',
        apiKey: 'my-key',
        apiSecret: 'dummy',
      }),
    ).toEqual({
      Authorization: 'GCS v1HMAC:my-key:Uzn/nH+uO6OH+dShiDkb8CWMXAtzi8A6ln3Rq3I5CTc=',
      Date: DATE_HEADER,
      'Content-Type': '',
    });
  });
});

describe('_build_request_url (payment_provider.py)', () => {
  test('prefixes the endpoint with the API version and the PSPID', () => {
    expect(buildRequestUrl('https://api.example.com', 'my-pspid', 'hostedcheckouts')).toBe(
      'https://api.example.com/v2/my-pspid/hostedcheckouts',
    );
  });
});

describe('_parse_response_error (payment_provider.py)', () => {
  test('joins the error messages with a comma', () => {
    expect(
      parseResponseError({ errors: [{ message: 'Invalid card' }, { message: 'Try again' }] }),
    ).toBe('Invalid card, Try again');
  });

  test('a missing message is empty and no errors is the empty string', () => {
    expect(parseResponseError({ errors: [{}] })).toBe('');
    expect(parseResponseError({})).toBe('');
    expect(parseResponseError({ errors: [] })).toBe('');
  });
});

describe('_get_default_payment_method_codes (payment_provider.py)', () => {
  test('Worldline activates only the card method by default', () => {
    expect([...getDefaultPaymentMethodCodes('worldline')]).toEqual(['card']);
  });

  test('another provider delegates to the base implementation', () => {
    expect([...getDefaultPaymentMethodCodes('custom')]).toEqual([]);
  });
});

describe('_compute_feature_support_fields (payment_provider.py)', () => {
  test('Worldline supports tokenization', () => {
    expect(getFeatureSupport('worldline')).toEqual({ support_tokenization: true });
  });

  test('another provider keeps its own compute', () => {
    expect(getFeatureSupport('custom')).toEqual({});
  });
});
