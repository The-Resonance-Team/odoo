import { describe, expect, test } from 'bun:test';

import {
  E_INVOO_API_URL,
  E_INVOO_TEST_API_URL,
  E_INVOO_TIMEOUT,
  classifyEInvooResponse,
  eInvooApiUrl,
  eInvooEndpointUrl,
  eInvooHeaders,
  eInvooNetworkError,
  eInvooPostRequest,
  formatEInvooResponse,
  upstreamStatusSucceeded,
} from '@odoo/addon-l10n-gr-edi-e-invoo-bridge';

describe('e-invoo endpoint', () => {
  test('selects the test or production host', () => {
    expect(E_INVOO_API_URL).toBe('https://e-invoo.com/aade/api');
    expect(E_INVOO_TEST_API_URL).toBe('https://test.e-invoo.com/aade/api');
    expect(eInvooApiUrl(true)).toBe(E_INVOO_TEST_API_URL);
    expect(eInvooApiUrl(false)).toBe(E_INVOO_API_URL);
    expect(eInvooEndpointUrl('send_invoice', true)).toBe(
      'https://test.e-invoo.com/aade/api/send_invoice',
    );
    expect(eInvooEndpointUrl('save_invoice_fpdf', false)).toBe(
      'https://e-invoo.com/aade/api/save_invoice_fpdf',
    );
  });

  test('bearer token and JSON accept headers', () => {
    expect(eInvooHeaders('token')).toEqual({
      Authorization: 'Bearer token',
      Accept: 'application/json',
    });
  });

  test('a failed HTTP request keeps the default request error message', () => {
    expect(eInvooNetworkError().message).toBe(
      'The electronic invoicing process could not be completed. Please retry later.',
    );
  });

  test('post transport values', () => {
    expect(E_INVOO_TIMEOUT).toEqual({ connect: 5, read: 30 });
    expect(
      eInvooPostRequest({ endpoint: 'send_invoice', testEnv: true, apiToken: 'token' }),
    ).toEqual({
      method: 'POST',
      url: 'https://test.e-invoo.com/aade/api/send_invoice',
      headers: { Authorization: 'Bearer token', Accept: 'application/json' },
      timeout: { connect: 5, read: 30 },
      allowRedirects: false,
    });
  });
});

describe('formatEInvooResponse', () => {
  test('keeps the status and a null response for an empty body', () => {
    expect(formatEInvooResponse({ statusCode: 204, content: '' })).toEqual({
      upstream_status: 204,
      response: null,
    });
    expect(formatEInvooResponse({ statusCode: 500, content: null })).toEqual({
      upstream_status: 500,
      response: null,
    });
  });

  test('parses a JSON body', () => {
    expect(
      formatEInvooResponse({
        statusCode: 200,
        content: '{"success": true, "mark": "400001900000001"}',
      }),
    ).toEqual({
      upstream_status: 200,
      response: { success: true, mark: '400001900000001' },
    });
  });

  test('swallows a JSON decoding error', () => {
    expect(formatEInvooResponse({ statusCode: 502, content: '<html>bad gateway</html>' })).toEqual({
      upstream_status: 502,
      response: null,
    });
  });

  test('a non-parsing error from response.json is not swallowed', () => {
    expect(() =>
      formatEInvooResponse({
        statusCode: 200,
        content: 'body',
        json: () => {
          throw new TypeError('boom');
        },
      }),
    ).toThrow('boom');
  });

  test('uses response.json when one is supplied', () => {
    expect(
      formatEInvooResponse({
        statusCode: 200,
        content: 'not json',
        json: () => ({ custom: true }),
      }),
    ).toEqual({ upstream_status: 200, response: { custom: true } });
  });
});

describe('classifyEInvooResponse', () => {
  const formatted = (response: unknown) => ({ upstream_status: 200, response });

  test('an invalid api token becomes an authentication error', () => {
    expect(
      classifyEInvooResponse(formatted({ success: false, error: 'Invalid API Token' })),
    ).toEqual({
      kind: 'authentication-error',
      message: 'The Methodoos API token is invalid.',
    });
    expect(
      classifyEInvooResponse(formatted({ success: false, error: 'invalid api token: abc' })),
    ).toEqual({
      kind: 'authentication-error',
      message: 'The Methodoos API token is invalid.',
    });
  });

  test('every other answer is returned unchanged', () => {
    const success = formatted({ success: true, mark: '1' });
    expect(classifyEInvooResponse(success)).toEqual({ kind: 'result', result: success });
    const otherError = formatted({ success: false, error: 'something else' });
    expect(classifyEInvooResponse(otherError)).toEqual({ kind: 'result', result: otherError });
    const noResponse = formatted(null);
    expect(classifyEInvooResponse(noResponse)).toEqual({ kind: 'result', result: noResponse });
    const nonStringError = formatted({ success: false, error: { message: 'invalid api token' } });
    expect(classifyEInvooResponse(nonStringError)).toEqual({
      kind: 'result',
      result: nonStringError,
    });
  });
});

describe('upstreamStatusSucceeded', () => {
  test('2xx only, with zero and null treated as -1', () => {
    for (const status of [200, 204, 299]) {
      expect(upstreamStatusSucceeded(status)).toBe(true);
    }
    for (const status of [199, 300, 404, 0, null, undefined]) {
      expect(upstreamStatusSucceeded(status)).toBe(false);
    }
  });
});
