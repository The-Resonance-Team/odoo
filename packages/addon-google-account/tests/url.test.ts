import { describe, expect, test } from 'bun:test';

import {
  buildUrlWithParams,
  getUrlHost,
  splitUrl,
  unparseUrl,
  urlDecodeQuery,
  urlEncode,
} from '../index';

// Expected values were produced with the Werkzeug compatibility functions
// Odoo installs (odoo-old/odoo/_monkeypatches/werkzeug.py) so they encode the
// exact Odoo 20 behavior, not a guess.

describe('urlEncode', () => {
  test('quote_plus keeps -._~ and turns spaces into +', () => {
    expect(urlEncode({ k: "a b+c/d:e@f!g'h(i)j*k~l.m-n_o%p&q=r" })).toBe(
      'k=a+b%2Bc%2Fd%3Ae%40f%21g%27h%28i%29j%2Ak~l.m-n_o%25p%26q%3Dr',
    );
  });

  test('encodes non-ASCII as UTF-8', () => {
    expect(urlEncode({ u: 'héllo ☃' })).toBe('u=h%C3%A9llo+%E2%98%83');
  });

  test('keeps an empty value but drops a null one', () => {
    expect(urlEncode({ z: null, a: '' })).toBe('a=');
  });
});

describe('urlDecodeQuery', () => {
  test('groups repeated keys like MultiDict and keeps empty keys and values', () => {
    expect(urlDecodeQuery('a=1&b=2&a=3&flag&empty=&=v&&x=%C3%A9+y')).toEqual([
      ['a', '1'],
      ['a', '3'],
      ['b', '2'],
      ['flag', ''],
      ['empty', ''],
      ['', 'v'],
      ['x', 'é y'],
    ]);
  });
});

describe('splitUrl and unparseUrl', () => {
  test('splits all five components', () => {
    expect(splitUrl('https://example.com/ret?x=1#frag')).toEqual({
      scheme: 'https',
      netloc: 'example.com',
      path: '/ret',
      query: 'x=1',
      fragment: 'frag',
    });
  });

  test('round-trips an absolute URL', () => {
    const url = 'https://example.com/ret?x=1#frag';
    expect(unparseUrl(splitUrl(url))).toBe(url);
  });

  test('a colon followed only by digits is a port, not a scheme', () => {
    expect(splitUrl('localhost:8069')).toEqual({
      scheme: '',
      netloc: '',
      path: 'localhost:8069',
      query: '',
      fragment: '',
    });
  });
});

describe('getUrlHost', () => {
  test('drops the port', () => {
    expect(getUrlHost('https://accounts.google.com:443/o/oauth2/token')).toBe(
      'accounts.google.com',
    );
  });

  test('drops credentials', () => {
    expect(getUrlHost('https://user:pass@example.com/x')).toBe('example.com');
  });

  test('keeps an IPv6 host without brackets', () => {
    expect(getUrlHost('https://[::1]:8069/')).toBe('::1');
  });

  test('is null without a netloc', () => {
    expect(getUrlHost('/relative?x=1')).toBeNull();
  });
});

describe('buildUrlWithParams', () => {
  test('replaces duplicates and keeps key positions (controller docstring)', () => {
    expect(buildUrlWithParams('/my?foo=bar&error=pay', { foo: 'bar2', alice: 'bob' })).toBe(
      '/my?foo=bar2&error=pay&alice=bob',
    );
  });

  test('keeps duplicates when asked (controller docstring)', () => {
    expect(buildUrlWithParams('/my?foo=bar&error=pay', { foo: 'bar2', alice: 'bob' }, false)).toBe(
      '/my?foo=bar&foo=bar2&error=pay&alice=bob',
    );
  });

  test('adds the first parameter to a URL without a query', () => {
    expect(buildUrlWithParams('/my', { auth_success: 'True' })).toBe('/my?auth_success=True');
  });

  test('keeps scheme, netloc and fragment', () => {
    expect(buildUrlWithParams('https://example.com/ret?x=1#frag', { x: '2' })).toBe(
      'https://example.com/ret?x=2#frag',
    );
  });

  test('the first value of a repeated key wins when duplicates are removed', () => {
    expect(buildUrlWithParams('/my?foo=bar&foo=baz', { foo: 'new' })).toBe('/my?foo=new');
  });

  test('all old values survive when duplicates are kept', () => {
    expect(buildUrlWithParams('/my?foo=bar&foo=baz', { foo: 'new' }, false)).toBe(
      '/my?foo=bar&foo=baz&foo=new',
    );
  });

  test('repeated keys are grouped like MultiDict when duplicates are kept', () => {
    expect(buildUrlWithParams('/my?a=1&b=2&a=3', {})).toBe('/my?a=1&b=2');
    expect(buildUrlWithParams('/my?a=1&b=2&a=3', {}, false)).toBe('/my?a=1&a=3&b=2');
  });

  test('decodes then re-encodes the query', () => {
    expect(buildUrlWithParams('/my?x=a+b&y=%C3%A9', { z: 'a b' })).toBe('/my?x=a+b&y=%C3%A9&z=a+b');
  });
});
