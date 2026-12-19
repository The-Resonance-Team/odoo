import { describe, expect, test } from 'bun:test';

import { quotePlus, urlEncode, urlJoin } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/urls.py (pinned 67611077d3ee)
//   urljoin :20-104

describe('urlJoin (urls.py:20-104)', () => {
  test('joins a relative path to the base path', () => {
    // The three examples of the Odoo docstring.
    expect(urlJoin('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(urlJoin('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
  });

  test('keeps the base scheme and host and refuses another one', () => {
    expect(() => urlJoin('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('accepts an absolute extra URL that matches the base', () => {
    expect(urlJoin('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
  });

  test('normalizes duplicate slashes', () => {
    expect(urlJoin('https://example.com/foo//', 'bar')).toBe('https://example.com/foo/bar');
    expect(urlJoin('http://localhost:8069', '/event/test-1/register')).toBe(
      'http://localhost:8069/event/test-1/register',
    );
  });

  test('refuses dot segments, including encoded ones', () => {
    expect(() => urlJoin('https://example.com', '/../etc')).toThrow('Dot segments are not allowed');
    expect(() => urlJoin('https://example.com', '/%2e%2e/etc')).toThrow(
      'Dot segments are not allowed',
    );
  });

  test('strips leading slashes and controls from the extra path', () => {
    expect(urlJoin('/', '\\example.com/')).toBe('/example.com/');
  });
});

describe('quotePlus and urlEncode', () => {
  test('quotes like urllib.parse.quote_plus', () => {
    expect(quotePlus('a b&c')).toBe('a+b%26c');
    expect(quotePlus("!'()*")).toBe('%21%27%28%29%2A');
    expect(quotePlus('é/~')).toBe('%C3%A9%2F~');
  });

  test('encodes parameters in insertion order', () => {
    expect(urlEncode({ action: 'TEMPLATE', text: 'A & B' })).toBe('action=TEMPLATE&text=A+%26+B');
  });
});
