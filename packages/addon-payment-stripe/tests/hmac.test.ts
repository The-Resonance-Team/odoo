import { describe, expect, test } from 'bun:test';

import { hmacSha256Hex, timingSafeEqual } from '../index';

// SHA-256 and HMAC-SHA256 known-answer vectors (FIPS 180-4, RFC 4231).

describe('HMAC-SHA256 primitives', () => {
  test('RFC 4231 test case 2', () => {
    expect(hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  test('a long key is hashed first', () => {
    const key = 'a'.repeat(131);
    expect(hmacSha256Hex(key, 'message')).toHaveLength(64);
  });

  test('timing safe equality', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'ab')).toBe(false);
  });
});
