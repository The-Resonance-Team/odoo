import { describe, expect, test } from 'bun:test';

const cryptoApi = (globalThis as unknown as { crypto: any }).crypto;

import {
  BancontactSignatureValidationError,
  IAT_KEY,
  ISS_KEY,
  ISS_VALUE,
  JTI_KEY,
  PATH_KEY,
  SUB_KEY,
  b64urlDecode,
  b64urlEncodeBytes,
  buildJwkCache,
  extractJwsParts,
  isJwkCacheFresh,
  resolveJwkAfterRefresh,
  resolveJwkFromCache,
  selectJwkByKid,
  validateCriticalHeaders,
  verifyBancontactSignature,
  verifyJwsSignature,
} from '../index';

function b64url(s: string): string {
  const G = globalThis as unknown as {
    TextEncoder: new () => { encode(s: string): Uint8Array };
    btoa: (s: string) => string;
  };
  const bytes = new G.TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return G.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function generateEs256() {
  const pair = await cryptoApi.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const jwk = (await cryptoApi.subtle.exportKey('jwk', pair.publicKey)) as unknown as Record<
    string,
    unknown
  >;
  return { pair, jwk: { ...jwk, kid: 'kid-es', alg: 'ES256', use: 'sig' } };
}

async function generateRs256() {
  const pair = await cryptoApi.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const jwk = (await cryptoApi.subtle.exportKey('jwk', pair.publicKey)) as unknown as Record<
    string,
    unknown
  >;
  return { pair, jwk: { ...jwk, kid: 'kid-rs', alg: 'RS256', use: 'sig' } };
}

function protectedHeader(overrides: Record<string, unknown> = {}) {
  return {
    alg: 'ES256',
    kid: 'kid-es',
    crit: [ISS_KEY, IAT_KEY, JTI_KEY, PATH_KEY, SUB_KEY],
    [ISS_KEY]: ISS_VALUE,
    [IAT_KEY]: '2026-02-12T12:00:00.000Z',
    [JTI_KEY]: 'unique-jti-12345',
    [PATH_KEY]: 'https://example.com/webhook',
    [SUB_KEY]: 'dummy-ppid',
    ...overrides,
  };
}

async function signDetached(
  privateKey: unknown,
  alg: 'ES256' | 'RS256',
  header: Record<string, unknown>,
  payload: Uint8Array,
): Promise<string> {
  const protectedB64 = b64url(JSON.stringify(header));
  const payloadB64 = b64urlEncodeBytes(payload);
  const signingInput = new (
    globalThis as unknown as { TextEncoder: new () => { encode(s: string): Uint8Array } }
  ).TextEncoder().encode(`${protectedB64}.${payloadB64}`);
  const sig =
    alg === 'ES256'
      ? new Uint8Array(
          await cryptoApi.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, signingInput),
        )
      : new Uint8Array(
          await cryptoApi.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, privateKey, signingInput),
        );
  return `${protectedB64}..${b64urlEncodeBytes(sig)}`;
}

describe('JWS parsing / cache (Odoo signature.py)', () => {
  test('extractJwsParts parses detached JWS', () => {
    const header = protectedHeader();
    const sig = `${b64url(JSON.stringify(header))}..sigbytes`;
    const parts = extractJwsParts(sig);
    expect(parts.kid).toBe('kid-es');
    expect(parts.protected[SUB_KEY]).toBe('dummy-ppid');
  });

  test('extractJwsParts rejects missing/malformed header', () => {
    expect(() => extractJwsParts(null)).toThrow('Missing Signature header');
    expect(() => extractJwsParts('abc')).toThrow('Malformed Signature format.');
    expect(() => extractJwsParts('a.b')).toThrow('Malformed Signature format.');
    expect(() => extractJwsParts(`notjson..sig`)).toThrow(
      'Unable to decode or parse protected header.',
    );
  });

  test('b64urlDecode errors on invalid data', () => {
    expect(() => b64urlDecode('%%%')).toThrow(BancontactSignatureValidationError);
  });

  test('JWK cache freshness and selection', () => {
    const now = new Date('2026-02-12T12:00:00Z');
    expect(isJwkCacheFresh({ timestamp: null, jwks: [] }, now)).toBe(false);
    expect(isJwkCacheFresh({ timestamp: '2026-02-12T06:00:00Z', jwks: [{ kid: 'a' }] }, now)).toBe(
      true,
    );
    expect(isJwkCacheFresh({ timestamp: '2026-02-11T00:00:00Z', jwks: [{ kid: 'a' }] }, now)).toBe(
      false,
    );
    expect(selectJwkByKid([{ kid: 'a' }, { kid: 'b' }], 'b')?.kid).toBe('b');

    const fresh = buildJwkCache(now, [{ kid: 'a', use: 'sig' }]);
    expect(resolveJwkFromCache(fresh, 'a', now)).toEqual({ jwk: { kid: 'a', use: 'sig' } });
    expect(resolveJwkFromCache(fresh, 'missing', now)).toEqual({ needsRefresh: true });

    expect(() => resolveJwkAfterRefresh([{ kid: 'x' }], 'y')).toThrow(
      'JWK with kid y not found after JWKS refresh',
    );
    expect(() => resolveJwkAfterRefresh([{ kid: 'x', use: 'enc' }], 'x')).toThrow(
      'not for signature use',
    );
  });
});

describe('validateCriticalHeaders (Odoo _validate_critical_headers)', () => {
  const now = new Date('2026-02-12T12:00:00Z');
  const url = 'https://example.com/webhook';

  test('accepts valid header (http/https path normalized)', () => {
    expect(() =>
      validateCriticalHeaders(
        protectedHeader({ [PATH_KEY]: 'http://example.com/webhook' }),
        'dummy-ppid',
        url,
        now,
      ),
    ).not.toThrow();
  });

  test('rejects wrong crit', () => {
    expect(() =>
      validateCriticalHeaders(protectedHeader({ crit: ['a'] }), 'dummy-ppid', url, now),
    ).toThrow('Invalid crit header');
  });

  test('rejects missing required header', () => {
    const h = protectedHeader();
    delete (h as Record<string, unknown>)[ISS_KEY];
    expect(() => validateCriticalHeaders(h, 'dummy-ppid', url, now)).toThrow(
      `Missing required protected header(s): ['${ISS_KEY}']`,
    );
  });

  test('rejects wrong issuer', () => {
    expect(() =>
      validateCriticalHeaders(protectedHeader({ [ISS_KEY]: 'Nope' }), 'dummy-ppid', url, now),
    ).toThrow('Invalid issuer: expected Payconiq, actual Nope');
  });

  test('rejects wrong iat (skew / format)', () => {
    expect(() =>
      validateCriticalHeaders(
        protectedHeader({ [IAT_KEY]: '2026-02-12T11:00:00.000Z' }),
        'dummy-ppid',
        url,
        now,
      ),
    ).toThrow('Invalid iat: expected within 60s skew, actual 3600s');
    expect(() =>
      validateCriticalHeaders(
        protectedHeader({ [IAT_KEY]: '2026-02-12T13:00:00.000Z' }),
        'dummy-ppid',
        url,
        now,
      ),
    ).toThrow('Invalid iat: expected within 60s skew, actual -3600s');
    expect(() =>
      validateCriticalHeaders(
        protectedHeader({ [IAT_KEY]: 'invalid-format' }),
        'dummy-ppid',
        url,
        now,
      ),
    ).toThrow('Invalid iat format: expected ISO 8601 timestamp, actual invalid-format');
  });

  test('rejects path mismatch and subject mismatch', () => {
    expect(() =>
      validateCriticalHeaders(
        protectedHeader({ [PATH_KEY]: 'https://example.com/other' }),
        'dummy-ppid',
        url,
        now,
      ),
    ).toThrow(
      'Path mismatch: expected https://example.com/webhook, actual https://example.com/other',
    );
    expect(() =>
      validateCriticalHeaders(protectedHeader({ [SUB_KEY]: 'wrong' }), 'dummy-ppid', url, now),
    ).toThrow('Invalid subject: expected dummy-ppid, actual wrong');
  });
});

describe('verifyJwsSignature / verifyBancontactSignature (Odoo _verify_jws_signature)', () => {
  test('verifies ES256 detached signature', async () => {
    const { pair, jwk } = await generateEs256();
    const payload = new (
      globalThis as unknown as { TextEncoder: new () => { encode(s: string): Uint8Array } }
    ).TextEncoder().encode('dummy payload');
    const header = protectedHeader({ kid: jwk.kid, alg: 'ES256' });
    const sig = await signDetached(pair.privateKey, 'ES256', header, payload);
    const parts = extractJwsParts(sig);
    await expect(
      verifyJwsSignature(jwk, parts.protectedB64, parts.signatureB64, payload),
    ).resolves.toBeUndefined();

    await expect(
      verifyBancontactSignature({
        signatureHeader: sig,
        payload,
        requestUrl: 'https://example.com/webhook',
        ppid: 'dummy-ppid',
        jwk,
        now: new Date('2026-02-12T12:00:00Z'),
      }),
    ).resolves.toMatchObject({ kid: 'kid-es' });
  });

  test('verifies RS256 detached signature', async () => {
    const { pair, jwk } = await generateRs256();
    const payload = new (
      globalThis as unknown as { TextEncoder: new () => { encode(s: string): Uint8Array } }
    ).TextEncoder().encode('dummy payload');
    const header = protectedHeader({ kid: jwk.kid, alg: 'RS256' });
    const sig = await signDetached(pair.privateKey, 'RS256', header, payload);
    const parts = extractJwsParts(sig);
    await expect(
      verifyJwsSignature(jwk, parts.protectedB64, parts.signatureB64, payload),
    ).resolves.toBeUndefined();
  });

  test('rejects tampered payload (ES256)', async () => {
    const { pair, jwk } = await generateEs256();
    const payload = new (
      globalThis as unknown as { TextEncoder: new () => { encode(s: string): Uint8Array } }
    ).TextEncoder().encode('dummy payload');
    const sig = await signDetached(
      pair.privateKey,
      'ES256',
      protectedHeader({ kid: jwk.kid, alg: 'ES256' }),
      payload,
    );
    const parts = extractJwsParts(sig);
    await expect(
      verifyJwsSignature(
        jwk,
        parts.protectedB64,
        parts.signatureB64,
        new (
          globalThis as unknown as { TextEncoder: new () => { encode(s: string): Uint8Array } }
        ).TextEncoder().encode('tampered payload'),
      ),
    ).rejects.toThrow('ECDSA signature verification failed.');
  });

  test('rejects unsupported algorithm', async () => {
    const { jwk } = await generateEs256();
    await expect(
      verifyJwsSignature({ ...jwk, alg: 'none' }, 'AAAA', 'AAAA', new Uint8Array()),
    ).rejects.toThrow('Unsupported JWK algorithm: expected ES256 or RS256, actual none');
  });
});
