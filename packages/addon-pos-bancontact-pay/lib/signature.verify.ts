// Odoo 20 source: addons/pos_bancontact_pay/controllers/signature.py.

import { IAT_KEY, ISS_KEY, ISS_VALUE, JTI_KEY, MAX_SKEW_SECONDS, PATH_KEY, SUB_KEY } from './const';
import { BancontactSignatureValidationError } from './errors';
import {
  Jwk,
  ProtectedHeader,
  ExtractedJws,
  g,
  b64urlDecode,
  b64urlEncodeBytes,
  extractJwsParts,
  assertJwkUsableForSignature,
} from './signature';

export function normalizeHttps(url: string): string {
  return url.replace('http://', 'https://');
}

export function parseIat(iatStr: unknown): Date {
  if (typeof iatStr !== 'string') {
    throw new BancontactSignatureValidationError(
      `Invalid iat format: expected ISO 8601 timestamp, actual ${String(iatStr)}`,
    );
  }
  // Odoo expects "%Y-%m-%dT%H:%M:%S.%fZ"
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)$/.exec(iatStr);
  if (!m) {
    throw new BancontactSignatureValidationError(
      `Invalid iat format: expected ISO 8601 timestamp, actual ${iatStr}`,
    );
  }
  const dt = new Date(iatStr);
  if (Number.isNaN(dt.getTime())) {
    throw new BancontactSignatureValidationError(
      `Invalid iat format: expected ISO 8601 timestamp, actual ${iatStr}`,
    );
  }
  return dt;
}

export function validateCriticalHeaders(
  protectedHeader: ProtectedHeader,
  ppid: string | null | undefined,
  requestUrl: string,
  now: Date,
): void {
  const crits = new Set((protectedHeader.crit as unknown[]) ?? []);
  const expectedCrits = new Set([ISS_KEY, IAT_KEY, JTI_KEY, PATH_KEY, SUB_KEY]);

  const missingCrits = [...expectedCrits].filter((k) => !crits.has(k)).sort();
  const unexpectedCrits = [...crits]
    .filter((k) => !expectedCrits.has(k as string))
    .sort() as string[];
  // Odoo compares as sets and reports sorted(expected), sorted(actual) on mismatch.
  const sameSize = crits.size === expectedCrits.size;
  const allPresent = missingCrits.length === 0 && unexpectedCrits.length === 0;
  if (!(sameSize && allPresent)) {
    const expectedSorted = [...expectedCrits].sort();
    const actualSorted = [...crits].map(String).sort();
    throw new BancontactSignatureValidationError(
      `Invalid crit header: expected [${expectedSorted.map((s) => `'${s}'`).join(', ')}], actual [${actualSorted.map((s) => `'${s}'`).join(', ')}]`,
    );
  }

  const required: Record<string, unknown> = {
    [ISS_KEY]: protectedHeader[ISS_KEY],
    [IAT_KEY]: protectedHeader[IAT_KEY],
    [JTI_KEY]: protectedHeader[JTI_KEY],
    [PATH_KEY]: protectedHeader[PATH_KEY],
    [SUB_KEY]: protectedHeader[SUB_KEY],
  };
  const missing = Object.entries(required)
    .filter(([, v]) => v === undefined || v === null)
    .map(([k]) => k);
  if (missing.length > 0) {
    throw new BancontactSignatureValidationError(
      `Missing required protected header(s): [${missing.map((s) => `'${s}'`).join(', ')}]`,
    );
  }

  const issuer = required[ISS_KEY];
  if (issuer !== ISS_VALUE) {
    throw new BancontactSignatureValidationError(
      `Invalid issuer: expected ${ISS_VALUE}, actual ${String(issuer)}`,
    );
  }

  const issuedAt = parseIat(required[IAT_KEY]);
  const delta = (now.getTime() - issuedAt.getTime()) / 1000;
  if (Math.abs(delta) > MAX_SKEW_SECONDS) {
    // Odoo formats delta as int seconds (%.0f)
    const deltaStr = Math.trunc(delta).toString();
    throw new BancontactSignatureValidationError(
      `Invalid iat: expected within ${MAX_SKEW_SECONDS}s skew, actual ${deltaStr}s`,
    );
  }

  const expectedPath = normalizeHttps(requestUrl);
  const jwsPath = normalizeHttps(String(protectedHeader[PATH_KEY]));
  if (jwsPath !== expectedPath) {
    throw new BancontactSignatureValidationError(
      `Path mismatch: expected ${expectedPath}, actual ${jwsPath}`,
    );
  }

  const subject = protectedHeader[SUB_KEY];
  if (!ppid || subject !== ppid) {
    throw new BancontactSignatureValidationError(
      `Invalid subject: expected ${String(ppid)}, actual ${String(subject)}`,
    );
  }
}

function jwkToImportable(jwk: Jwk): {
  algorithm: { name: string; namedCurve?: string; hash?: string };
  format: 'jwk';
} {
  const alg = jwk.alg;
  if (alg === 'ES256') {
    return { algorithm: { name: 'ECDSA', namedCurve: 'P-256' }, format: 'jwk' };
  }
  if (alg === 'RS256') {
    return { algorithm: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, format: 'jwk' };
  }
  throw new BancontactSignatureValidationError(
    `Unsupported JWK algorithm: expected ES256 or RS256, actual ${String(alg)}`,
  );
}

export async function verifyJwsSignature(
  jwk: Jwk,
  protectedB64: string,
  signatureB64: string,
  payload: Uint8Array,
): Promise<void> {
  const payloadB64 = b64urlEncodeBytes(payload);
  const signedData = new g.TextEncoder().encode(`${protectedB64}.${payloadB64}`);
  const signatureBytes = b64urlDecode(signatureB64);

  const alg = jwk.alg;
  if (alg !== 'ES256' && alg !== 'RS256') {
    throw new BancontactSignatureValidationError(
      `Unsupported JWK algorithm: expected ES256 or RS256, actual ${String(alg)}`,
    );
  }

  let key: unknown;
  try {
    const params = jwkToImportable(jwk);
    // WebCrypto JWK import
    key = await g.crypto.subtle.importKey(
      'jwk',
      jwk as unknown as object,
      params.algorithm,
      false,
      ['verify'],
    );
  } catch (e) {
    if (e instanceof BancontactSignatureValidationError) throw e;
    throw new BancontactSignatureValidationError('Unable to import JWK');
  }

  let ok = false;
  try {
    if (alg === 'ES256') {
      // JWS uses raw r||s signature (64 bytes) which is what WebCrypto expects.
      ok = await g.crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key,
        signatureBytes,
        signedData,
      );
    } else {
      ok = await g.crypto.subtle.verify(
        { name: 'RSASSA-PKCS1-v1_5' },
        key,
        signatureBytes,
        signedData,
      );
    }
  } catch {
    ok = false;
  }

  if (!ok) {
    if (alg === 'ES256') {
      throw new BancontactSignatureValidationError('ECDSA signature verification failed.');
    }
    throw new BancontactSignatureValidationError('RSA signature verification failed.');
  }
}

export type VerifySignatureInput = {
  signatureHeader: string | null | undefined;
  payload: Uint8Array;
  requestUrl: string;
  ppid: string | null | undefined;
  jwk: Jwk;
  now: Date;
};

/**
 * Full verification decision (no HTTP/cache I/O): parse JWS, verify signature
 * with the provided JWK, then validate protected critical headers.
 */
export async function verifyBancontactSignature(
  input: VerifySignatureInput,
): Promise<ExtractedJws> {
  const {
    protectedB64,
    signatureB64,
    kid,
    protected: header,
  } = extractJwsParts(input.signatureHeader);
  // Odoo verifies signature before header checks.
  await verifyJwsSignature(input.jwk, protectedB64, signatureB64, input.payload);
  validateCriticalHeaders(header, input.ppid, input.requestUrl, input.now);
  // Also ensure JWK is usable for signature (Odoo checks on refresh path; safe to assert)
  assertJwkUsableForSignature(input.jwk, kid);
  return { protectedB64, signatureB64, kid, protected: header };
}
