// Odoo 20 source: addons/pos_bancontact_pay/controllers/signature.py.

import {
  IAT_KEY,
  ISS_KEY,
  ISS_VALUE,
  JTI_KEY,
  JWKS_TTL_HOURS,
  MAX_SKEW_SECONDS,
  PATH_KEY,
  SUB_KEY,
} from "./const";
import { BancontactSignatureValidationError } from "./errors";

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
  importKey(format: "jwk", keyData: object, algorithm: object, extractable: boolean, keyUsages: string[]): Promise<unknown>;
  verify(algorithm: object, key: unknown, signature: Uint8Array, data: Uint8Array): Promise<boolean>;
};
const g = globalThis as unknown as {
  atob: (s: string) => string;
  btoa: (s: string) => string;
  TextDecoder: new (encoding: string, opts?: { fatal?: boolean }) => { decode(input: Uint8Array): string };
  TextEncoder: new () => { encode(input: string): Uint8Array };
  crypto: { subtle: Subtle };
};

export function b64urlDecode(data: string): Uint8Array {
  try {
    // Odoo appends "==" before urlsafe_b64decode; normalize to valid base64 padding.
    const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
    const bin = g.atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    throw new BancontactSignatureValidationError("Base64url decode error");
  }
}

export function b64urlEncodeBytes(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return g.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function utf8Decode(bytes: Uint8Array): string {
  return new g.TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function extractJwsParts(signatureHeader: string | null | undefined): ExtractedJws {
  if (!signatureHeader) {
    throw new BancontactSignatureValidationError("Missing Signature header");
  }

  const parts = signatureHeader.split(".");
  if (parts.length !== 3) {
    throw new BancontactSignatureValidationError("Malformed Signature format.");
  }
  // Detached JWS: protected..signature (middle payload is empty)
  const protectedB64 = parts[0]!;
  const signatureB64 = parts[2]!;

  let protectedHeader: ProtectedHeader;
  let kid: string;
  try {
    const protectedJson = utf8Decode(b64urlDecode(protectedB64));
    protectedHeader = JSON.parse(protectedJson) as ProtectedHeader;
    if (!protectedHeader || typeof protectedHeader !== "object" || typeof protectedHeader.kid !== "string") {
      throw new Error("missing kid");
    }
    kid = protectedHeader.kid;
  } catch (e) {
    if (e instanceof BancontactSignatureValidationError) throw e;
    throw new BancontactSignatureValidationError("Unable to decode or parse protected header.");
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
  const use = (jwk.use ?? "sig") as string;
  if (use !== "sig") {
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
    if (jwk && (jwk.use ?? "sig") === "sig") {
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

export function normalizeHttps(url: string): string {
  return url.replace("http://", "https://");
}

export function parseIat(iatStr: unknown): Date {
  if (typeof iatStr !== "string") {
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
  const unexpectedCrits = [...crits].filter((k) => !expectedCrits.has(k as string)).sort() as string[];
  // Odoo compares as sets and reports sorted(expected), sorted(actual) on mismatch.
  const sameSize = crits.size === expectedCrits.size;
  const allPresent = missingCrits.length === 0 && unexpectedCrits.length === 0;
  if (!(sameSize && allPresent)) {
    const expectedSorted = [...expectedCrits].sort();
    const actualSorted = [...crits].map(String).sort();
    throw new BancontactSignatureValidationError(
      `Invalid crit header: expected [${expectedSorted.map((s) => `'${s}'`).join(", ")}], actual [${actualSorted.map((s) => `'${s}'`).join(", ")}]`,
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
      `Missing required protected header(s): [${missing.map((s) => `'${s}'`).join(", ")}]`,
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

function jwkToImportable(jwk: Jwk): { algorithm: { name: string; namedCurve?: string; hash?: string }; format: "jwk" } {
  const alg = jwk.alg;
  if (alg === "ES256") {
    return { algorithm: { name: "ECDSA", namedCurve: "P-256" }, format: "jwk" };
  }
  if (alg === "RS256") {
    return { algorithm: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, format: "jwk" };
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
  if (alg !== "ES256" && alg !== "RS256") {
    throw new BancontactSignatureValidationError(
      `Unsupported JWK algorithm: expected ES256 or RS256, actual ${String(alg)}`,
    );
  }

  let key: unknown;
  try {
    const params = jwkToImportable(jwk);
    // WebCrypto JWK import
    key = await g.crypto.subtle.importKey(
      "jwk",
      jwk as unknown as object,
      params.algorithm,
      false,
      ["verify"],
    );
  } catch (e) {
    if (e instanceof BancontactSignatureValidationError) throw e;
    throw new BancontactSignatureValidationError("Unable to import JWK");
  }

  let ok = false;
  try {
    if (alg === "ES256") {
      // JWS uses raw r||s signature (64 bytes) which is what WebCrypto expects.
      ok = await g.crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        signatureBytes,
signedData,
      );
    } else {
      ok = await g.crypto.subtle.verify(
        { name: "RSASSA-PKCS1-v1_5" },
        key,
        signatureBytes,
signedData,
      );
    }
  } catch (e) {
    ok = false;
  }

  if (!ok) {
    if (alg === "ES256") {
      throw new BancontactSignatureValidationError("ECDSA signature verification failed.");
    }
    throw new BancontactSignatureValidationError("RSA signature verification failed.");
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
export async function verifyBancontactSignature(input: VerifySignatureInput): Promise<ExtractedJws> {
  const { protectedB64, signatureB64, kid, protected: header } = extractJwsParts(
    input.signatureHeader,
  );
  // Odoo verifies signature before header checks.
  await verifyJwsSignature(input.jwk, protectedB64, signatureB64, input.payload);
  validateCriticalHeaders(header, input.ppid, input.requestUrl, input.now);
  // Also ensure JWK is usable for signature (Odoo checks on refresh path; safe to assert)
  assertJwkUsableForSignature(input.jwk, kid);
  return { protectedB64, signatureB64, kid, protected: header };
}
