import { describe, expect, test } from 'bun:test';

import { iriToUri, resolveBaseUrl } from '../index';

// Odoo 20 source: addons/website_payment/models/payment_provider.py:50-59,
// and werkzeug 3.x urls.iri_to_uri.

describe('iriToUri (werkzeug urls.iri_to_uri)', () => {
  test('an ASCII URL is kept, only unsafe characters are quoted', () => {
    expect(iriToUri('https://example.com/')).toBe('https://example.com/');
    expect(iriToUri('https://example.com/a b?q=1 2#f g')).toBe(
      'https://example.com/a%20b?q=1%202#f%20g',
    );
  });

  test('each component keeps its own safe characters', () => {
    // Path: %!$&'()*+,/:;=@ ; query adds ? ; fragment adds #.
    expect(iriToUri('https://e.com/a:1@b/c?q=x:y@z/w=1&v=2#f:g@h/i?j=k#l')).toBe(
      'https://e.com/a:1@b/c?q=x:y@z/w=1&v=2#f:g@h/i?j=k#l',
    );
    expect(iriToUri('https://e.com/p?q="x"')).toBe('https://e.com/p?q=%22x%22');
  });

  test('a non-ASCII path is UTF-8 percent-encoded', () => {
    expect(iriToUri('https://example.com/päth')).toBe('https://example.com/p%C3%A4th');
  });

  test('a non-ASCII hostname is punycoded', () => {
    // Python: 'münchen.de'.encode('idna') == b'xn--mnchen-3ya.de'.
    expect(iriToUri('https://münchen.de/päth')).toBe('https://xn--mnchen-3ya.de/p%C3%A4th');
    // Python: '日本語.jp'.encode('idna') == b'xn--wgv71a119e.jp'.
    expect(iriToUri('https://日本語.jp/')).toBe('https://xn--wgv71a119e.jp/');
  });

  test('an IPv6 host keeps its brackets and port', () => {
    expect(iriToUri('http://[::1]:8069/x')).toBe('http://[::1]:8069/x');
  });

  test('the userinfo is quoted and the hostname lowercased', () => {
    expect(iriToUri('https://user:pa ss@EX.com:443/a')).toBe('https://user:pa%20ss@ex.com:443/a');
  });

  test('the port is normalized and port 0 is dropped', () => {
    expect(iriToUri('http://example.com:080/')).toBe('http://example.com:80/');
    // Python's `if parts.port:` skips 0.
    expect(iriToUri('http://example.com:0/')).toBe('http://example.com/');
  });

  test('a missing netloc follows urlunsplit', () => {
    expect(iriToUri('')).toBe('');
    expect(iriToUri('mailto:a@b')).toBe('mailto:a@b');
    expect(iriToUri('//host/p')).toBe('//host/p');
    expect(iriToUri('http://example.com')).toBe('http://example.com');
  });

  test('invalid IPv6 brackets and ports raise', () => {
    expect(() => iriToUri('http://[::1/')).toThrow('Invalid IPv6 URL');
    expect(() => iriToUri('http://example.com:abc/')).toThrow('Port could not be cast');
    expect(() => iriToUri('http://example.com:70000/')).toThrow('Port out of range');
  });
});

describe('resolveBaseUrl (payment_provider.py:50-59)', () => {
  const fallback = 'https://backend.example.com';

  test('the request url root wins outside cron', () => {
    expect(
      resolveBaseUrl({ urlRoot: 'https://shop.example.com/', fallbackBaseUrl: fallback }),
    ).toBe('https://shop.example.com/');
    expect(
      resolveBaseUrl({
        urlRoot: 'https://shop.example.com/',
        isCron: false,
        fallbackBaseUrl: fallback,
      }),
    ).toBe('https://shop.example.com/');
  });

  test('cron jobs keep the super value', () => {
    expect(
      resolveBaseUrl({
        urlRoot: 'https://shop.example.com/',
        isCron: true,
        fallbackBaseUrl: fallback,
      }),
    ).toBe(fallback);
  });

  test('no request or an empty url root keeps the super value', () => {
    expect(resolveBaseUrl({ urlRoot: null, fallbackBaseUrl: fallback })).toBe(fallback);
    expect(resolveBaseUrl({ urlRoot: '', fallbackBaseUrl: fallback })).toBe(fallback);
    expect(resolveBaseUrl({ fallbackBaseUrl: fallback })).toBe(fallback);
  });
});
