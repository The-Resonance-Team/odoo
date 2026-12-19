import { describe, expect, test } from 'bun:test';

import {
  base64urlToBytes,
  bytesEqual,
  bytesToBase64url,
  bytesToBase64urlPadded,
  hexToBytes,
  utf8Decode,
  utf8Encode,
} from '../index';
import { YUBIKEY } from './fixtures';

// Odoo 20 source: _vendor/webauthn/helpers/base64url_to_bytes.py and
// bytes_to_base64url.py, mobile_utils.py.
describe('base64url helpers (bytes_to_base64url.py:4-8, base64url_to_bytes.py:4-12)', () => {
  test('encodes without padding and decodes back', () => {
    expect(bytesToBase64url(utf8Encode('2'))).toBe('Mg');
    expect([...base64urlToBytes('Mg')]).toEqual([0x32]);
    expect(bytesToBase64url(new Uint8Array([0xfb, 0xff]))).toBe('-_8');
  });

  test('the padded encoder keeps the padding Odoo stores for public keys', () => {
    expect(bytesToBase64urlPadded(utf8Encode('2'))).toBe('Mg==');
    expect(bytesToBase64url(utf8Encode('2'))).toBe('Mg');
    expect(bytesToBase64urlPadded(base64urlToBytes(YUBIKEY.publicKey))).toBe(YUBIKEY.publicKey);
  });

  test('decodes missing and extra padding like Python', () => {
    expect([...base64urlToBytes('Mg===')]).toEqual([0x32]);
    expect([...base64urlToBytes('Mg')]).toEqual([0x32]);
    expect([...base64urlToBytes('M g')]).toEqual([0x32]);
  });

  test('rejects a one-character remainder', () => {
    expect(() => base64urlToBytes('M')).toThrow(RangeError);
  });

  test('round-trips a stored public key', () => {
    const bytes = base64urlToBytes(YUBIKEY.publicKey);
    expect(bytesToBase64urlPadded(bytes)).toBe(YUBIKEY.publicKey);
    expect(base64urlToBytes(bytesToBase64url(bytes))).toEqual(bytes);
  });
});

describe('hex and bytes helpers (mobile_utils.py:13-14)', () => {
  test('decodes hex pairs in either case', () => {
    expect([...hexToBytes('d67300')]).toEqual([0xd6, 0x73, 0x00]);
    expect([...hexToBytes('D67300')]).toEqual([0xd6, 0x73, 0x00]);
  });

  test('rejects odd lengths and non-hex digits', () => {
    expect(() => hexToBytes('d67')).toThrow(RangeError);
    expect(() => hexToBytes('zz')).toThrow(RangeError);
  });

  test('compares bytes by content', () => {
    expect(bytesEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(bytesEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(bytesEqual(new Uint8Array([1]), new Uint8Array([1, 0]))).toBe(false);
  });

  test('UTF-8 round-trips', () => {
    expect(utf8Decode(utf8Encode('passké'))).toBe('passké');
  });
});
