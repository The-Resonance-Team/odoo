// Odoo 20 source: addons/pos_bancontact_pay/controllers/signature.py.

import { JWKS_TTL_HOURS } from './const';
import { BancontactSignatureValidationError } from './errors';

export type Jwk = {
  kid?: string;
  kty?: string;
  use?: string;
  alg?: string;
  crv?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
  [key: string]: unknown;
};

export type JwkCache = {
  timestamp: string | null;
  jwks: Jwk[];
};

export type ProtectedHeader = {
  kid?: string;
  alg?: string;
  crit?: string[];
  [key: string]: unknown;
};

export type ExtractedJws = {
  protectedB64: string;
  signatureB64: string;
  kid: string;
  protected: ProtectedHeader;
};

type Subtle = {
  importKey(
    format: 'jwk',
    keyData: object,
    algorithm: object,
    extractable: boolean,
    keyUsages: string[],
  ): Promise<unknown>;
  verify(
    algorithm: object,
    key: unknown,
    signature: Uint8Array,
    data: Uint8Array,
  ): Promise<boolean>;
};
export const g = globalThis as unknown as {
  atob: (s: string) => string;
  btoa: (s: string) => string;
  TextDecoder: new (
    encoding: string,
    opts?: { fatal?: boolean },
  ) => { decode(input: Uint8Array): string };
  TextEncoder: new () => { encode(input: string): Uint8Array };
  crypto: { subtle: Subtle };
};

export function b64urlDecode(data: string): Uint8Array {
  try {
    // Odoo appends "==" before urlsafe_b64decode; normalize to valid base64 padding.
    const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, '=');
    const bin = g.atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    throw new BancontactSignatureValidationError('Base64url decode error');
  }
}

export function b64urlEncodeBytes(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return g.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function utf8Decode(bytes: Uint8Array): string {
  return new g.TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function extractJwsParts(signatureHeader: string | null | undefined): ExtractedJws {
  if (!signatureHeader) {
    throw new BancontactSignatureValidationError('Missing Signature header');
  }

  const parts = signatureHeader.split('.');
  if (parts.length !== 3) {
    throw new BancontactSignatureValidationError('Malformed Signature format.');
  }
  // Detached JWS: protected..signature (middle payload is empty)
  const protectedB64 = parts[0]!;
  const signatureB64 = parts[2]!;

  let protectedHeader: ProtectedHeader;
  let kid: string;
  try {
    const protectedJson = utf8Decode(b64urlDecode(protectedB64));
    protectedHeader = JSON.parse(protectedJson) as ProtectedHeader;
    if (
      !protectedHeader ||
      typeof protectedHeader !== 'object' ||
      typeof protectedHeader.kid !== 'string'
    ) {
      throw new Error('missing kid');
    }
    kid = protectedHeader.kid;
  } catch (e) {
    if (e instanceof BancontactSignatureValidationError) throw e;
    throw new BancontactSignatureValidationError('Unable to decode or parse protected header.');
  }

  return { protectedB64, signatureB64, kid, protected: protectedHeader };
}

export function isJwkCacheFresh(cache: JwkCache, now: Date): boolean {
  if (!cache.jwks || cache.jwks.length === 0 || !cache.timestamp) return false;
  const ts = new Date(cache.timestamp);
  if (Number.isNaN(ts.getTime())) return false;
  const ageMs = now.getTime() - ts.getTime();
  return ageMs >= 0 && ageMs < JWKS_TTL_HOURS * 60 * 60 * 1000;
}

export function selectJwkByKid(jwks: Jwk[], kid: string): Jwk | null {
  for (const key of jwks) {
    if (key && key.kid === kid) return key;
  }
  return null;
}

export function assertJwkUsableForSignature(jwk: Jwk, kid: string): void {
  const use = (jwk.use ?? 'sig') as string;
  if (use !== 'sig') {
    throw new BancontactSignatureValidationError(
      `JWK with kid ${kid} is not for signature use: expected 'sig', actual '${use}'`,
    );
  }
}

/**
 * Pure cache/JWKS selection decision mirroring Odoo _get_jwk_by_kid.
 * The caller performs the HTTP fetch when `needsRefresh` is true and passes
 * the fetched JWKS back via `resolveJwkAfterRefresh`.
 */
export function resolveJwkFromCache(
  cache: JwkCache,
  kid: string,
  now: Date,
): { jwk: Jwk } | { needsRefresh: true } {
  if (isJwkCacheFresh(cache, now)) {
    const jwk = selectJwkByKid(cache.jwks, kid);
    if (jwk && (jwk.use ?? 'sig') === 'sig') {
      return { jwk };
    }
  } else {
    // stale/missing cache: Odoo resets jwks list to [] before lookup
    const jwk = selectJwkByKid([], kid);
    if (jwk) return { jwk };
  }
  return { needsRefresh: true };
}

export function resolveJwkAfterRefresh(jwks: Jwk[], kid: string): Jwk {
  const jwk = selectJwkByKid(jwks, kid);
  if (!jwk) {
    throw new BancontactSignatureValidationError(
      `JWK with kid ${kid} not found after JWKS refresh`,
    );
  }
  assertJwkUsableForSignature(jwk, kid);
  return jwk;
}

export function buildJwkCache(now: Date, jwks: Jwk[]): JwkCache {
  return { timestamp: now.toISOString(), jwks };
}
