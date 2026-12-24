import { describe, expect, test } from 'bun:test';

import { encodeQueryString, searchPath } from '../index';

// Odoo source: odoo-old/addons/website_customer/controllers/main.py:156 uses
// werkzeug.urls.url_encode (Werkzeug 3.0.1) for the search path.

describe('encodeQueryString', () => {
  test('an empty mapping encodes to an empty string', () => {
    expect(encodeQueryString({})).toBe('');
  });

  test('keeps the mapping order', () => {
    expect(encodeQueryString({ z: '1', a: '2' })).toBe('z=1&a=2');
  });

  test('quotes a space as %20, not +', () => {
    expect(encodeQueryString({ search: 'foo bar' })).toBe('search=foo%20bar');
  });

  test('keeps the werkzeug safe characters / and :', () => {
    expect(encodeQueryString({ search: 'a/b:c' })).toBe('search=a/b:c');
  });

  test('quotes characters encodeURIComponent leaves alone', () => {
    expect(encodeQueryString({ search: "!~*'()" })).toBe('search=%21%7E%2A%27%28%29');
  });

  test('quotes non-ASCII as UTF-8 bytes with uppercase hex', () => {
    expect(encodeQueryString({ search: 'é' })).toBe('search=%C3%A9');
    expect(encodeQueryString({ search: '😀' })).toBe('search=%F0%9F%98%80');
  });

  test('quotes keys too', () => {
    expect(encodeQueryString({ 'a b': 'c' })).toBe('a%20b=c');
  });

  test('repeats a key for a list value', () => {
    expect(encodeQueryString({ tag_id: ['3', '5'] })).toBe('tag_id=3&tag_id=5');
  });

  test('an empty list writes nothing', () => {
    expect(encodeQueryString({ tag_id: [] })).toBe('');
  });
});

describe('searchPath', () => {
  test('always keeps the leading question mark', () => {
    expect(searchPath({})).toBe('?');
  });

  test('encodes the posted filters', () => {
    expect(searchPath({ search: 'foo bar', tag_id: 'x' })).toBe('?search=foo%20bar&tag_id=x');
  });
});
