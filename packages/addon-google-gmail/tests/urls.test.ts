import { describe, expect, test } from 'bun:test';

import { quotePlus, splitUrl, unparseUrl, unquote, urlEncode, urlJoin } from '../index';

// Odoo 20 sources: odoo-old/odoo/tools/urls.py and the Werkzeug compatibility
// layer at odoo-old/odoo/_monkeypatches/werkzeug.py. Expected strings were
// produced by running those functions (urllib.parse) at the pinned checkout.

describe('quotePlus (urllib.parse.quote_plus)', () => {
  test('keeps unreserved characters and encodes a space as plus', () => {
    expect(quotePlus('a b')).toBe('a+b');
    expect(quotePlus('_.-~')).toBe('_.-~');
  });

  test('encodes the characters encodeURIComponent leaves alone', () => {
    expect(quotePlus("!'()*")).toBe('%21%27%28%29%2A');
    expect(quotePlus('/:@&=+$,#')).toBe('%2F%3A%40%26%3D%2B%24%2C%23');
  });

  test('encodes UTF-8 bytes in upper-case hex', () => {
    expect(quotePlus('é')).toBe('%C3%A9');
    expect(quotePlus('日本')).toBe('%E6%97%A5%E6%9C%AC');
  });
});

describe('urlEncode (werkzeug url_encode, _monkeypatches/werkzeug.py:884-912)', () => {
  test('encodes a mapping in insertion order', () => {
    expect(urlEncode({ model: 'ir.mail_server', rec_id: 42, csrf_token: 'abc123' })).toBe(
      'model=ir.mail_server&rec_id=42&csrf_token=abc123',
    );
  });

  test('stringifies like Python str and drops None values', () => {
    expect(urlEncode({ a: true, b: false, c: null, d: undefined, e: 7 })).toBe(
      'a=True&b=False&e=7',
    );
  });

  test('accepts entry iterables', () => {
    expect(
      urlEncode([
        ['x', '1'],
        ['y', 'a b'],
      ]),
    ).toBe('x=1&y=a+b');
  });
});

describe('urlJoin (odoo/tools/urls.py:23-88)', () => {
  test('joins a base with an absolute path', () => {
    expect(urlJoin('https://example.com', '/google_gmail/confirm')).toBe(
      'https://example.com/google_gmail/confirm',
    );
    expect(urlJoin('http://localhost:8069/sub', '/google_gmail/confirm')).toBe(
      'http://localhost:8069/sub/google_gmail/confirm',
    );
  });

  test('keeps the base path for a deeper base', () => {
    expect(urlJoin('https://example.com/odoo/', '/google_gmail/iap_confirm?model=x&rec_id=1')).toBe(
      'https://example.com/odoo/google_gmail/iap_confirm?model=x&rec_id=1',
    );
  });

  test('reproduces the docstring examples', () => {
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(urlJoin('https://example.com/data/', '/?lang=fr')).toBe(
      'https://example.com/data/?lang=fr',
    );
  });

  test('joins a relative path and normalizes double slashes', () => {
    expect(urlJoin('https://example.com/base/', 'relative/path')).toBe(
      'https://example.com/base/relative/path',
    );
    expect(urlJoin('https://example.com/base', '/x')).toBe('https://example.com/base/x');
  });

  test('rejects a foreign scheme or host', () => {
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('rejects dot segments, including percent-encoded ones', () => {
    expect(() => urlJoin('https://example.com/foo', '/../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => urlJoin('https://example.com/foo', '/%2e%2e/bar')).toThrow(
      'Dot segments are not allowed',
    );
  });
});

describe('splitUrl / unparseUrl / unquote', () => {
  test('split and unparse round-trip a URL', () => {
    const parts = splitUrl('https://user@example.com:8443/a/b?x=1#frag');
    expect(parts).toEqual({
      scheme: 'https',
      netloc: 'user@example.com:8443',
      path: '/a/b',
      query: 'x=1',
      fragment: 'frag',
    });
    expect(unparseUrl(parts)).toBe('https://user@example.com:8443/a/b?x=1#frag');
  });

  test('unquote decodes percent escapes as UTF-8 and keeps invalid escapes', () => {
    expect(unquote('/a%20b/%C3%A9')).toBe('/a b/é');
    expect(unquote('/a%zz')).toBe('/a%zz');
    expect(() => unquote('/%FF')).toThrow();
  });
});
