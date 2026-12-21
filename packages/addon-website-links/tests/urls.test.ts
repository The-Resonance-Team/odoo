import { describe, expect, test } from 'bun:test';

import { urlJoin, UrlJoinError } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/urls.py:7-81.
// The first three cases are the doctest examples at :43-54.

describe('urlJoin (odoo/tools/urls.py:20-81)', () => {
  test('joins a relative path under the base path', () => {
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
  });

  test('keeps the base scheme and host for a matching absolute extra', () => {
    expect(urlJoin('https://api.example.com/v1/', 'https://api.example.com/v1/users/42')).toBe(
      'https://api.example.com/v1/users/42',
    );
  });

  test('rejects an absolute extra on another host', () => {
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(UrlJoinError);
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
    try {
      urlJoin('https://example.com/foo', 'http://8.8.8.8/foo');
    } catch (error) {
      expect((error as UrlJoinError).code).toBe('absolute-url');
    }
  });

  test('rejects a same-host absolute extra outside the base path', () => {
    expect(() => urlJoin('https://example.com/v1/', 'https://example.com/v2/foo')).toThrow(
      UrlJoinError,
    );
    expect(urlJoin('https://example.com', 'https://example.com/foo')).toBe(
      'https://example.com/foo',
    );
  });

  test('merges a query-only extra', () => {
    expect(urlJoin('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
  });

  test('takes query and fragment from the extra and drops the base ones', () => {
    expect(urlJoin('https://example.com/base?old=1#frag', '/new?x=2#y')).toBe(
      'https://example.com/base/new?x=2#y',
    );
    expect(urlJoin('https://example.com/data', '#frag')).toBe('https://example.com/data#frag');
  });

  test('normalizes repeated slashes', () => {
    expect(urlJoin('https://example.com/a//b/', '/c')).toBe('https://example.com/a/b/c');
    expect(urlJoin('https://example.com/', '/r/')).toBe('https://example.com/r/');
  });

  test('an extra starting with // is an authority, not a path', () => {
    // urlsplit('//c') has netloc 'c', so the absolute check rejects it.
    expect(() => urlJoin('https://example.com/a/', '//c')).toThrow(UrlJoinError);
  });

  test('works on a relative base path', () => {
    expect(urlJoin('/foo', '/bar')).toBe('/foo/bar');
  });

  test('strips a leading backslash so the join cannot become an authority', () => {
    // odoo/tools/urls.py:69-73.
    expect(urlJoin('/', '\\example.com/')).toBe('/example.com/');
  });

  test('rejects dot segments, including percent-encoded ones', () => {
    // odoo/tools/urls.py:7-10, 78-79.
    expect(() => urlJoin('https://example.com/foo', '../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => urlJoin('https://example.com/a/%2e%2e/b', '/r/')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => urlJoin('https://example.com/a%2F..%2Fb', '')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => urlJoin('https://example.com/a/../b', '')).toThrow(UrlJoinError);
  });

  test('keeps malformed percent escapes literal, like Python unquote', () => {
    expect(urlJoin('https://example.com/%zz', '/r/')).toBe('https://example.com/%zz/r/');
  });

  test('rejects a path that is not valid UTF-8', () => {
    // Python raises UnicodeDecodeError from unquote(errors='strict').
    expect(() => urlJoin('https://example.com/%FF', '')).toThrow(UrlJoinError);
  });
});
