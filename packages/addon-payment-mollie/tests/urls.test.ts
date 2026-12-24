import { describe, expect, test } from 'bun:test';

import { joinUrl } from '@odoo/addon-payment-mollie';

// Ported from odoo.tools.urls.urljoin (odoo-old/odoo/tools/urls.py).
describe('joinUrl', () => {
  test('joins a relative path onto the base path and merges the query', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
  });

  test('keeps the base path when the extra is only a query', () => {
    expect(joinUrl('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
  });

  test('drops the base query and fragment', () => {
    expect(joinUrl('https://example.com/base?x=1#frag', '/next')).toBe(
      'https://example.com/base/next',
    );
  });

  test('collapses repeated slashes in the path', () => {
    expect(joinUrl('https://example.com//foo', '/bar')).toBe('https://example.com/foo/bar');
  });

  test('merges the extra fragment', () => {
    expect(joinUrl('https://example.com/a', '/b#frag')).toBe('https://example.com/a/b#frag');
  });

  test('accepts an absolute extra URL within the base', () => {
    expect(joinUrl('https://example.com/foo', 'https://example.com/foo/bar?x=1')).toBe(
      'https://example.com/foo/bar?x=1',
    );
  });

  test('rejects an absolute extra URL outside the base', () => {
    expect(() => joinUrl('https://example.com/foo', 'https://example.com/other')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
    expect(() => joinUrl('https://example.com/foo', 'http://example.com/foo/bar')).toThrow();
    expect(() => joinUrl('https://example.com/foo', 'https://8.8.8.8/foo')).toThrow();
  });

  test('rejects dot segments, including percent-encoded ones', () => {
    expect(() => joinUrl('https://example.com/foo', '/../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => joinUrl('https://example.com/foo', '/%2E%2E/bar')).toThrow(
      'Dot segments are not allowed',
    );
  });
});
