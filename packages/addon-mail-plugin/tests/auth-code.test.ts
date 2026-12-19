import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';

import {
  AUTH_CHECK_VERSION,
  decodeAuthCode,
  encodeAuthCode,
  planAccessToken,
  resolveAccessTokenExpirationDays,
} from '@odoo/addon-mail-plugin';
import type { AuthCodePayload } from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/authenticate.py.
// _get_auth_code_data :96-110, _generate_auth_code :112-128,
// auth_access_token :67-94, auth_check_version :58-62.

const secret = 'secret';

/** The test signer: a hex HMAC digest, like odoo.tools.misc.hmac. */
function sign(data: Uint8Array): string {
  return createHmac('sha256', secret).update(data).digest('hex');
}

function verify(data: Uint8Array, signature: Uint8Array): boolean {
  const expected = new TextEncoder().encode(sign(data));
  return Buffer.from(expected).equals(Buffer.from(signature));
}

const payload: AuthCodePayload = {
  scope: 'outlook',
  name: 'Gmail',
  timestamp: 1700000000,
  uid: 2,
};

// Expected codes computed with Python:
//   data = json.dumps(payload, sort_keys=True).encode()
//   sig = hmac.new(b'secret', data, sha256).hexdigest().encode()
//   base64(data) + '.' + base64(sig)
const GMAIL_CODE =
  'eyJuYW1lIjogIkdtYWlsIiwgInNjb3BlIjogIm91dGxvb2siLCAidGltZXN0YW1wIjogMTcwMDAwMDAwMCwgInVpZCI6IDJ9' +
  '.NWI3Y2FhN2M4OTBiZDU4YmY4NGNjYjYyNjA5ZjY0MjRmOTcyMWFmMzdjMjQ1NWU2NDU1YTI1YjQ0OWVmOWM1ZQ==';

describe('encodeAuthCode (_generate_auth_code, authenticate.py:112-128)', () => {
  test('sorts keys, uses Python JSON spacing and base64-encodes both parts', () => {
    expect(encodeAuthCode({ ...payload, sign })).toBe(GMAIL_CODE);
  });

  test('escapes non-ASCII names like json.dumps(ensure_ascii=True)', () => {
    const code = encodeAuthCode({ ...payload, name: 'Boîte à outils', sign });
    expect(code).toBe(
      'eyJuYW1lIjogIkJvXHUwMGVldGUgXHUwMGUwIG91dGlscyIsICJzY29wZSI6ICJvdXRsb29rIiwgInRpbWVzdGFtcCI6IDE3MDAwMDAwMDAsICJ1aWQiOiAyfQ==' +
        '.ZDBkZDBiMzQwZGMzNDFlMjEwNDk5YzZjMWFlMTUxYWI5M2Q5OWFkZmE3ZmUxNDRjOTQ3MTcyNDVkNjhlNTNlYg==',
    );
  });

  test('keeps the JSON escapes of quotes and newlines', () => {
    const code = encodeAuthCode({ ...payload, name: 'Line1\nLine2 "quoted"', sign });
    expect(code).toBe(
      'eyJuYW1lIjogIkxpbmUxXG5MaW5lMiBcInF1b3RlZFwiIiwgInNjb3BlIjogIm91dGxvb2siLCAidGltZXN0YW1wIjogMTcwMDAwMDAwMCwgInVpZCI6IDJ9' +
        '.MjljNjhiMzIxNjI0Njc4NzQyMTc5ZWE0MjY2YTg0OTIzY2NmMzhiMjUzODBhMGUwYWVlMjA5YWIwYTI0Mjc4MQ==',
    );
  });
});

describe('decodeAuthCode (_get_auth_code_data, authenticate.py:96-110)', () => {
  test('round-trips a signed payload', () => {
    const code = encodeAuthCode({ ...payload, sign });
    expect(decodeAuthCode(code, { verify, now: 1700000100 })).toEqual(payload);
  });

  test('the three-minute window is inclusive: 180 seconds is valid, 181 is not', () => {
    const code = encodeAuthCode({ ...payload, sign });
    expect(decodeAuthCode(code, { verify, now: payload.timestamp + 180 })).not.toBeNull();
    expect(decodeAuthCode(code, { verify, now: payload.timestamp + 181 })).toBeNull();
  });

  test('a wrong signature is rejected', () => {
    const code = encodeAuthCode({ ...payload, sign });
    const wrongVerify = () => false;
    expect(decodeAuthCode(code, { verify: wrongVerify, now: payload.timestamp })).toBeNull();
  });

  test('a malformed code is rejected instead of raising', () => {
    expect(decodeAuthCode('no-dot', { verify, now: 0 })).toBeNull();
    expect(decodeAuthCode('a.b.c', { verify, now: 0 })).toBeNull();
    expect(decodeAuthCode('A.signature', { verify, now: 0 })).toBeNull();
    expect(decodeAuthCode('.', { verify, now: 0 })).toBeNull();
  });

  test('a signed payload missing typed fields is rejected', () => {
    const data = new TextEncoder().encode('{"scope": "outlook"}');
    const code = `${Buffer.from(data).toString('base64')}.${Buffer.from(new TextEncoder().encode(sign(data))).toString('base64')}`;
    expect(decodeAuthCode(code, { verify, now: 0 })).toBeNull();
  });
});

describe('planAccessToken (auth_access_token, authenticate.py:67-94)', () => {
  const validPayload = payload;

  test('an absent code is Invalid code', () => {
    expect(planAccessToken({ verifyAuthCode: () => validPayload })).toEqual({
      kind: 'error',
      error: 'Invalid code',
    });
  });

  test('an unverifiable code is Invalid code', () => {
    expect(planAccessToken({ authCode: 'bad', verifyAuthCode: () => null })).toEqual({
      kind: 'error',
      error: 'Invalid code',
    });
  });

  test('a non-outlook scope is Invalid scope', () => {
    expect(
      planAccessToken({
        authCode: 'code',
        verifyAuthCode: () => ({ ...validPayload, scope: 'gmail' }),
      }),
    ).toEqual({ kind: 'error', error: 'Invalid scope' });
  });

  test('a valid code yields the plugin scope, the name and the uid', () => {
    expect(
      planAccessToken({ authCode: 'code', verifyAuthCode: () => validPayload, expirationDays: 12 }),
    ).toEqual({
      kind: 'access-token',
      scope: 'odoo.plugin.outlook',
      name: 'Gmail',
      uid: 2,
      expirationDays: 12,
    });
  });

  test('the expiration defaults to 30 and non-positive values fall back to 30', () => {
    expect(resolveAccessTokenExpirationDays(null)).toBe(30);
    expect(resolveAccessTokenExpirationDays(undefined)).toBe(30);
    expect(resolveAccessTokenExpirationDays(0)).toBe(30);
    expect(resolveAccessTokenExpirationDays(-4)).toBe(30);
    expect(resolveAccessTokenExpirationDays(1)).toBe(1);
  });

  test('the addin version is 2', () => {
    expect(AUTH_CHECK_VERSION).toBe(2);
  });
});
