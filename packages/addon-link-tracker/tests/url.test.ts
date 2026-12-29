// Ports of Odoo 20 link_tracker URL behavior: test_link_tracker.py
// test_absolute_url, test_create and test_search_short_url, plus the
// werkzeug helpers Odoo monkeypatches.
import { describe, expect, test } from 'bun:test';

import {
  absoluteUrl,
  encodeQuery,
  joinUrl,
  parseQuery,
  qrcodeDownloadUrl,
  setQueryParam,
  shortUrl,
  shortUrlHost,
  splitUrl,
  unparseUrl,
  unquotePlus,
  validateUrl,
} from '../index';

describe('validate_url (odoo/tools/mail.py:525-529; test_create)', () => {
  test('a URL without an allowed scheme gets http://', () => {
    expect(validateUrl('odoo.com')).toBe('http://odoo.com');
    expect(validateUrl('example.com')).toBe('http://example.com');
  });

  test('allowed schemes are kept', () => {
    expect(validateUrl('http://test.example.com')).toBe('http://test.example.com');
    expect(validateUrl('https://odoo.com')).toBe('https://odoo.com');
    expect(validateUrl('ftp://odoo.com')).toBe('ftp://odoo.com');
    expect(validateUrl('ftps://odoo.com')).toBe('ftps://odoo.com');
  });

  test('a bare host and port is a path, not a scheme', () => {
    expect(splitUrl('localhost:8069').scheme).toBe('');
    expect(validateUrl('localhost:8069')).toBe('http://localhost:8069');
  });

  test('an unsupported scheme is prefixed like Odoo does', () => {
    expect(validateUrl('mailto:info@odoo.com')).toBe('http://mailto:info@odoo.com');
  });
});

describe('_compute_absolute_url (link_tracker.py:69-76; test_absolute_url)', () => {
  const base = 'https://test.odoo.com';

  test('a URL with a scheme is kept as is', () => {
    expect(absoluteUrl('https://odoo.com', base)).toBe('https://odoo.com');
  });

  test('a URL without a scheme is joined to the base URL', () => {
    expect(absoluteUrl('odoo', base)).toBe('https://test.odoo.com/odoo');
    expect(absoluteUrl('/test?a=example.com', base)).toBe(
      'https://test.odoo.com/test?a=example.com',
    );
  });
});

describe('_compute_short_url_host and _compute_short_url (link_tracker.py:89-99)', () => {
  test('the host is the base URL plus /r/', () => {
    expect(shortUrlHost('https://test.odoo.com')).toBe('https://test.odoo.com/r/');
  });

  test('the short URL joins host and code', () => {
    expect(shortUrl('https://test.odoo.com/r/', 'abc123')).toBe('https://test.odoo.com/r/abc123');
  });

  test('an empty code keeps the trailing slash', () => {
    expect(shortUrl('https://test.odoo.com/r/', '')).toBe('https://test.odoo.com/r/');
  });

  test('an absolute code or dot segments raise the Odoo UserError message', () => {
    expect(() => shortUrl('https://test.odoo.com/r/', 'https://evil.com/x')).toThrow(
      'Please enter valid short URL code.',
    );
    expect(() => shortUrl('https://test.odoo.com/r/', '..')).toThrow(
      'Please enter valid short URL code.',
    );
  });
});

describe('url_parse/url_unparse round trip', () => {
  const cases = [
    'https://test.odoo.com/r/abc',
    '/test?a=example.com',
    'odoo',
    'http://external.com/test?a=example.com#x',
  ];
  for (const value of cases) {
    test(value, () => expect(unparseUrl(splitUrl(value))).toBe(value));
  }
});

describe('urljoin (odoo/tools/urls.py:20-81)', () => {
  test('relative paths append to the base path', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
  });

  test('absolute extras must match the base', () => {
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow();
    expect(joinUrl('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('dot segments are refused', () => {
    expect(() => joinUrl('https://example.com/', '../etc')).toThrow();
  });
});

describe('query helpers (werkzeug url_decode/url_encode)', () => {
  test('decoding keeps order, duplicates and empty values', () => {
    expect(parseQuery('a=1&a=2&b=x+y&c')).toEqual([
      ['a', '1'],
      ['a', '2'],
      ['b', 'x y'],
      ['c', ''],
    ]);
    expect(encodeQuery(parseQuery('a=1&a=2&b=x+y&c'))).toBe('a=1&a=2&b=x+y&c=');
  });

  test('setting a key replaces all its values at the first position', () => {
    const pairs = parseQuery('a=1&b=2&a=3');
    expect(setQueryParam(pairs, 'a', '9')).toEqual([
      ['a', '9'],
      ['b', '2'],
    ]);
    expect(setQueryParam(pairs, 'c', '4')).toEqual([
      ['a', '1'],
      ['b', '2'],
      ['a', '3'],
      ['c', '4'],
    ]);
  });

  test('unquote_plus decodes UTF-8 and keeps malformed escapes', () => {
    expect(unquotePlus('caf%C3%A9+x')).toBe('café x');
    expect(unquotePlus('100%')).toBe('100%');
  });
});

describe('action_download_qrcode (link_tracker.py:300-308)', () => {
  test('the short URL is quote_plus encoded in the barcode report URL', () => {
    expect(qrcodeDownloadUrl('https://test.odoo.com/r/abc')).toBe(
      '/report/barcode/QR/https%3A%2F%2Ftest.odoo.com%2Fr%2Fabc?width=500&height=500&download=1',
    );
  });
});
