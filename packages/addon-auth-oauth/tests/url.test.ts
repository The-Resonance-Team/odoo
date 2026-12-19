import { describe, expect, test } from 'bun:test';

import { urlEncode, urlQuotePlus, urlUnquotePlus } from '../index';

// Expected values were produced with Python's urllib.parse.quote_plus /
// unquote_plus, which is what werkzeug's url_quote_plus / url_unquote_plus
// delegate to (Odoo: addons/auth_oauth/controllers/main.py:46,56,125).

describe('urlQuotePlus (main.py:56,125)', () => {
  test('keeps Python always-safe characters and encodes a space as plus', () => {
    expect(urlQuotePlus('openid profile email')).toBe('openid+profile+email');
    expect(urlQuotePlus('a+b~c*d')).toBe('a%2Bb~c%2Ad');
    expect(urlQuotePlus('a_b-c.d~e')).toBe('a_b-c.d~e');
  });

  test('percent-encodes reserved characters', () => {
    expect(urlQuotePlus('http://localhost:8069/auth_oauth/signin')).toBe(
      'http%3A%2F%2Flocalhost%3A8069%2Fauth_oauth%2Fsignin',
    );
    expect(urlQuotePlus('{"d": "db"}')).toBe('%7B%22d%22%3A+%22db%22%7D');
  });

  test('encodes UTF-8 bytes', () => {
    expect(urlQuotePlus("l'été")).toBe('l%27%C3%A9t%C3%A9');
  });
});

describe('urlUnquotePlus (main.py:125)', () => {
  test('turns plus back into a space and decodes UTF-8', () => {
    expect(urlUnquotePlus('openid+profile+email')).toBe('openid profile email');
    expect(urlUnquotePlus('l%27%C3%A9t%C3%A9')).toBe("l'été");
  });

  test('round-trips urlQuotePlus', () => {
    const value = "http://localhost:8069/web?a=1&b=l'été+2";
    expect(urlUnquotePlus(urlQuotePlus(value))).toBe(value);
  });

  test('is lenient like Python: invalid escapes stay, bad bytes are replaced', () => {
    expect(urlUnquotePlus('%zz')).toBe('%zz');
    expect(urlUnquotePlus('%FF')).toBe('\uFFFD');
    expect(urlUnquotePlus('100%')).toBe('100%');
  });
});

describe('urlEncode (main.py:38-46)', () => {
  test('keeps insertion order and joins with ampersands', () => {
    expect(
      urlEncode({
        response_type: 'token',
        client_id: 'abc',
        redirect_uri: 'http://localhost:8069/auth_oauth/signin',
      }),
    ).toBe(
      'response_type=token&client_id=abc&redirect_uri=http%3A%2F%2Flocalhost%3A8069%2Fauth_oauth%2Fsignin',
    );
  });

  test('a null or undefined value emits the bare key like Python None', () => {
    expect(urlEncode({ a: '1', b: null, c: undefined, d: 'x y' })).toBe('a=1&b&c&d=x+y');
  });
});
