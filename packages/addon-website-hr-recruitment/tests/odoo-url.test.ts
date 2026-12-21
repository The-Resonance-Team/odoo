import { describe, expect, test } from 'bun:test';

import { urlEncode, urlJoin } from '../index';

// Odoo 20 sources: odoo/tools/urls.py:20-90 (urljoin) and
// odoo/_monkeypatches/werkzeug.py:465-490, 586-591 (url_encode).

describe('urlJoin (odoo/tools/urls.py:20-90)', () => {
  test('joins a base URL with a relative path', () => {
    expect(urlJoin('https://example.com', '/jobs')).toBe('https://example.com/jobs');
  });

  test('keeps the base sub-path', () => {
    expect(urlJoin('https://example.com/website', '/jobs/developer')).toBe(
      'https://example.com/website/jobs/developer',
    );
  });

  test('merges the extra query and fragment and drops the base query', () => {
    // urljoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(urlJoin('https://example.com', '/jobs?x=1#apply')).toBe(
      'https://example.com/jobs?x=1#apply',
    );
  });

  test('normalizes repeated slashes', () => {
    expect(urlJoin('https://example.com/', '/jobs///x')).toBe('https://example.com/jobs/x');
  });

  test('accepts an absolute extra on the same scheme, host and path', () => {
    expect(urlJoin('https://example.com/base', 'https://example.com/base/jobs')).toBe(
      'https://example.com/base/jobs',
    );
  });

  test('refuses an absolute extra with another host', () => {
    // urljoin('https://example.com/foo', 'http://8.8.8.8/foo') -> ValueError
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('refuses dot segments', () => {
    expect(() => urlJoin('https://example.com', '/jobs/../secret')).toThrow(
      'Dot segments are not allowed',
    );
  });

  test('refuses encoded dot segments', () => {
    expect(() => urlJoin('https://example.com', '/jobs/%2e%2e/secret')).toThrow(
      'Dot segments are not allowed',
    );
  });
});

describe('urlEncode (odoo/_monkeypatches/werkzeug.py:465-490)', () => {
  test('keeps the insertion order', () => {
    expect(urlEncode({ utm_campaign: 'Job', utm_medium: 'Website', utm_source: 'LinkedIn' })).toBe(
      'utm_campaign=Job&utm_medium=Website&utm_source=LinkedIn',
    );
  });

  test('omits null values', () => {
    // if value_str is None: continue (:476-478)
    expect(urlEncode({ a: '1', b: null, c: undefined, d: '2' })).toBe('a=1&d=2');
  });

  test('quote_plus encodes spaces and reserved characters', () => {
    expect(urlEncode({ q: 'a b/c:d+e' })).toBe('q=a+b%2Fc%3Ad%2Be');
  });

  test('keeps the always-safe characters', () => {
    expect(urlEncode({ q: 'AZaz09_.-~' })).toBe('q=AZaz09_.-~');
  });

  test('encodes UTF-8 bytes', () => {
    expect(urlEncode({ q: 'é' })).toBe('q=%C3%A9');
  });
});
