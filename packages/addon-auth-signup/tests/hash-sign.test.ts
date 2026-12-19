import { describe, expect, test } from 'bun:test';

import { hashSign, SignupTokenError, verifyHashSigned } from '../index';

// Source: odoo-old/odoo/tools/misc.py:1828-1883 (Odoo 20 @ 67611077d3ee).
// The expected tokens were produced by the Odoo Python implementation with
// the same secret and values.

const SECRET = 'test-secret';
const SCOPE = 'signup';

describe('hashSign (misc.py:1828-1853)', () => {
  test('matches the Python wire format byte for byte', () => {
    expect(
      hashSign({
        secret: SECRET,
        scope: SCOPE,
        messageValues: [7, [11, 12], 1766000000, 'signup'],
        expirationTimestamp: 1766100000,
      }),
    ).toBe(
      'ASCMRGkAAAAAhPBrJU6KSpj2HVqW1ZwQL463S2wcd5D6JNYaw4MIphNbNywgWzExLCAxMl0sIDE3NjYwMDAwMDAsICJzaWdudXAiXQ',
    );
  });

  test('a token without expiration uses a zero timestamp', () => {
    expect(
      hashSign({
        secret: SECRET,
        scope: SCOPE,
        messageValues: [3, [], null, null],
        expirationTimestamp: 0,
      }),
    ).toBe('AQAAAAAAAAAAr9CGQtYMRH4-Ydl7dAU6kDlGudqdRE0LvBKNywL4A5FbMywgW10sIG51bGwsIG51bGxd');
  });

  test('no padding in the urlsafe payload', () => {
    const token = hashSign({ secret: SECRET, scope: SCOPE, messageValues: [1] });
    expect(token).not.toContain('=');
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('verifyHashSigned (misc.py:1856-1883)', () => {
  const values = [7, [11, 12], 1766000000, 'signup'];
  const token = hashSign({
    secret: SECRET,
    scope: SCOPE,
    messageValues: values,
    expirationTimestamp: 1766100000,
  });

  test('round-trips the message values', () => {
    expect(
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: token,
        now: new Date(1766000000 * 1000),
      }),
    ).toEqual(values);
  });

  test('an expired token is rejected, strictly before the timestamp', () => {
    expect(
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: token,
        now: new Date(1766100000 * 1000),
      }),
    ).toBeNull();
    expect(
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: token,
        now: new Date(1766099999 * 1000),
      }),
    ).toEqual(values);
  });

  test('a zero expiration never expires', () => {
    const never = hashSign({ secret: SECRET, scope: SCOPE, messageValues: ['x'] });
    expect(
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: never,
        now: new Date(9999999999 * 1000),
      }),
    ).toEqual(['x']);
  });

  test('a wrong secret or a tampered payload is rejected', () => {
    expect(
      verifyHashSigned({ secret: 'other', scope: SCOPE, payload: token, now: new Date(0) }),
    ).toBeNull();
    const raw = Buffer.from(token, 'base64url');
    raw[raw.length - 1] ^= 1;
    expect(
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: raw.toString('base64url'),
        now: new Date(0),
      }),
    ).toBeNull();
  });

  test('a wrong scope is rejected', () => {
    expect(
      verifyHashSigned({ secret: SECRET, scope: 'other', payload: token, now: new Date(0) }),
    ).toBeNull();
  });

  test('an unknown version or a truncated token throws', () => {
    const unknownVersion = Buffer.concat([Buffer.from([2]), Buffer.alloc(40)]).toString(
      'base64url',
    );
    expect(() =>
      verifyHashSigned({ secret: SECRET, scope: SCOPE, payload: unknownVersion }),
    ).toThrow(SignupTokenError);
    expect(() =>
      verifyHashSigned({
        secret: SECRET,
        scope: SCOPE,
        payload: Buffer.from([1, 2, 3]).toString('base64url'),
      }),
    ).toThrow('Malformed signup token');
  });
});
