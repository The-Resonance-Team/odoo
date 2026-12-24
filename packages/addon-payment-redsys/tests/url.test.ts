import { describe, expect, test } from 'bun:test';

import { joinUrl } from '@odoo/addon-payment-redsys';

// Source: odoo/tools/urls.py:20-81, including its docstring examples.
describe('joinUrl', () => {
  test('keeps the base path instead of resolving an absolute extra path', () => {
    expect(joinUrl('https://sis.redsys.es/sis', '/realizarPago')).toBe(
      'https://sis.redsys.es/sis/realizarPago',
    );
    expect(joinUrl('http://localhost:8069', '/payment/redsys/return')).toBe(
      'http://localhost:8069/payment/redsys/return',
    );
  });

  test('merges the extra query and fragment (urls.py:45-46,53-54)', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://api.example.com/data/', '/?lang=fr')).toBe(
      'https://api.example.com/data/?lang=fr',
    );
    expect(joinUrl('https://example.com/base', '/x#top')).toBe('https://example.com/base/x#top');
  });

  test('an absolute extra must stay on the base scheme, host and path', () => {
    expect(joinUrl('https://example.com/foo', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('dot segments are refused after decoding', () => {
    expect(() => joinUrl('https://example.com/foo', '/../bar')).toThrow(
      'Dot segments are not allowed',
    );
    expect(() => joinUrl('https://example.com/foo', '/%2E%2E/bar')).toThrow(
      'Dot segments are not allowed',
    );
  });

  test('a leading double slash cannot become an authority override', () => {
    expect(joinUrl('/', '\\example.com/')).toBe('/example.com/');
    expect(() => joinUrl('https://example.com/foo', '//example.com/foo/bar')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });
});
