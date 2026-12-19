import { describe, expect, test } from 'bun:test';

import {
  ALLOWED_GOOGLE_REQUEST_HOSTS,
  GOOGLE_API_BASE_URL,
  GOOGLE_TOKEN_ENDPOINT,
  classifyRequestMethod,
  interpretGoogleHttpError,
  interpretGoogleResponse,
  isAllowedGoogleRequestUrl,
  parseGoogleResponseDate,
  redactParamsForLog,
  unsupportedMethodMessage,
} from '../index';

// Source: odoo-old/addons/google_account/models/google_service.py :107-162.

describe('isAllowedGoogleRequestUrl', () => {
  test('allows the token endpoint and the API base', () => {
    expect(ALLOWED_GOOGLE_REQUEST_HOSTS).toEqual(['accounts.google.com', 'www.googleapis.com']);
    expect(isAllowedGoogleRequestUrl(GOOGLE_TOKEN_ENDPOINT, '')).toBe(true);
    expect(isAllowedGoogleRequestUrl('/oauth2/v4/token', GOOGLE_API_BASE_URL)).toBe(true);
  });

  test('rejects any other host', () => {
    expect(isAllowedGoogleRequestUrl('https://evil.example/token', '')).toBe(false);
    expect(isAllowedGoogleRequestUrl('https://accounts.google.com.evil.example/x', '')).toBe(false);
  });
});

describe('redactParamsForLog', () => {
  test('keeps four characters of the secret and masks the rest', () => {
    expect(redactParamsForLog({ client_secret: 'abcdefghijkl', other: 1 })).toEqual({
      client_secret: 'abcdxxxxxxxxxxxx',
      other: 1,
    });
  });

  test('masks a secret shorter than four characters too', () => {
    expect(redactParamsForLog({ client_secret: 'abc' })).toEqual({
      client_secret: 'abcxxxxxxxxxxxx',
    });
  });

  test('copies the parameters instead of mutating them', () => {
    const params = { client_secret: 'secret', other: 1 };
    redactParamsForLog(params);
    expect(params.client_secret).toBe('secret');
  });

  test('parses string parameters as JSON first', () => {
    expect(redactParamsForLog('{"client_secret": "123456789"}')).toEqual({
      client_secret: '1234xxxxxxxxxxxx',
    });
  });

  test('treats a falsy JSON document as an empty object', () => {
    expect(redactParamsForLog('null')).toEqual({});
  });
});

describe('classifyRequestMethod', () => {
  test('GET and DELETE send query parameters', () => {
    expect(classifyRequestMethod('GET')).toBe('query');
    expect(classifyRequestMethod('delete')).toBe('query');
  });

  test('POST, PATCH and PUT send a form body', () => {
    expect(classifyRequestMethod('POST')).toBe('form');
    expect(classifyRequestMethod('Patch')).toBe('form');
    expect(classifyRequestMethod('PUT')).toBe('form');
  });

  test('anything else is unsupported', () => {
    expect(classifyRequestMethod('HEAD')).toBeNull();
    expect(unsupportedMethodMessage('HEAD')).toBe(
      'Method not supported [HEAD] not in [GET, POST, PUT, PATCH or DELETE]!',
    );
  });
});

describe('interpretGoogleResponse', () => {
  test('a 204 has no body', () => {
    expect(interpretGoogleResponse(204, { ignored: true })).toBe(false);
  });

  test('any other status keeps the parsed body', () => {
    expect(interpretGoogleResponse(200, { access_token: 'a' })).toEqual({ access_token: 'a' });
  });
});

describe('interpretGoogleHttpError', () => {
  test('a 204 or 404 becomes an empty response', () => {
    expect(interpretGoogleHttpError(204)).toEqual({ handled: true, status: 204, response: '' });
    expect(interpretGoogleHttpError(404)).toEqual({ handled: true, status: 404, response: '' });
  });

  test('other errors are re-raised by the caller', () => {
    expect(interpretGoogleHttpError(500)).toEqual({ handled: false });
  });
});

describe('parseGoogleResponseDate', () => {
  const fallback = new Date('2020-01-01T00:00:00Z');

  test('parses an RFC 1123 GMT date', () => {
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00 GMT', fallback)).toEqual(
      new Date('2015-10-21T07:28:00Z'),
    );
  });

  test('accepts UTC and lowercase names like Python strptime', () => {
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00 UTC', fallback)).toEqual(
      new Date('2015-10-21T07:28:00Z'),
    );
    expect(parseGoogleResponseDate('wed, 21 oct 2015 07:28:00 gmt', fallback)).toEqual(
      new Date('2015-10-21T07:28:00Z'),
    );
  });

  test('keeps the fallback for formats Python strptime rejects', () => {
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00', fallback)).toBe(fallback);
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00 +0000', fallback)).toBe(fallback);
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00 PST', fallback)).toBe(fallback);
    expect(parseGoogleResponseDate('Wed, 21 Oct 2015 07:28:00 CEST', fallback)).toBe(fallback);
    expect(parseGoogleResponseDate('', fallback)).toBe(fallback);
    expect(parseGoogleResponseDate(null, fallback)).toBe(fallback);
  });

  test('rejects an out-of-range date instead of rolling it over', () => {
    expect(parseGoogleResponseDate('Tue, 31 Feb 2015 07:28:00 GMT', fallback)).toBe(fallback);
  });
});
