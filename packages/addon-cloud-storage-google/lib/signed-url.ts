// Pure port of the Google Cloud Storage V4 signed URL helper.
// Source: odoo-old/addons/cloud_storage_google/utils/cloud_storage_google_utils.py
//   DEFAULT_ENDPOINT          :19
//   SEVEN_DAYS                :20
//   get_expiration_seconds_v4 :24-60
//   get_v4_now_dtstamps       :63-72
//   get_canonical_headers     :75-109
//   generate_signed_url_v4    :112-290
// The google-auth credential object is caller-supplied (only the signer email
// and the raw signing operation are used) and the clock is passed in, so the
// function is deterministic. The SHA-256 is node:crypto, as in addon-iap.

import { createHash } from 'node:crypto';

import { pythonQuote } from './python-url';
import { GOOGLE_CLOUD_STORAGE_ENDPOINT } from './storage-url';

/** `SEVEN_DAYS` (cloud_storage_google_utils.py:20), the maximum V4 URL age. */
export const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;

/**
 * An expiration in Odoo's accepted types: a number of seconds (Python `int`
 * or `timedelta.total_seconds()`) or a point in time (Python aware
 * `datetime`; a naive datetime is built as a UTC `Date` by the caller).
 */
export type SignedUrlExpiration = number | Date;

/**
 * The part of a google-auth `Signing` credential the signer needs:
 * `signer_email` and `sign_bytes` (cloud_storage_google_utils.py:210,287).
 */
export interface SignedUrlSigner {
  readonly signerEmail: string;
  signBytes(data: Uint8Array): Uint8Array;
}

export type HeaderInput =
  | Readonly<Record<string, string>>
  | readonly (readonly [string, string])[]
  | null
  | undefined;

export interface V4Timestamps {
  readonly timestamp: string;
  readonly datestamp: string;
}

export interface CanonicalHeaders {
  readonly canonicalHeaders: readonly string[];
  readonly orderedHeaders: readonly (readonly [string, string])[];
}

/**
 * `get_expiration_seconds_v4` (cloud_storage_google_utils.py:24-60): a
 * number is used as seconds, a Date becomes the truncated difference from
 * `now`, and more than seven days raises. Odoo raises TypeError for any
 * other type and ValueError for the seven-day limit.
 */
export function getExpirationSecondsV4(expiration: SignedUrlExpiration, now: Date): number {
  if (typeof expiration !== 'number' && !(expiration instanceof Date)) {
    throw new TypeError(
      `Expected an integer timestamp, datetime, or timedelta. Got ${typeof expiration}`,
    );
  }
  const seconds =
    typeof expiration === 'number'
      ? Math.trunc(expiration)
      : Math.trunc((expiration.getTime() - now.getTime()) / 1000);
  if (seconds > SEVEN_DAYS_IN_SECONDS) {
    throw new RangeError(`Max allowed expiration interval is seven days ${SEVEN_DAYS_IN_SECONDS}`);
  }
  return seconds;
}

/**
 * `get_v4_now_dtstamps` (cloud_storage_google_utils.py:63-72): the UTC
 * timestamp and datestamp in V4 format.
 */
export function getV4NowDtstamps(now: Date): V4Timestamps {
  const iso = now.toISOString();
  const datestamp = iso.slice(0, 10).replaceAll('-', '');
  return { timestamp: `${datestamp}T${iso.slice(11, 19).replaceAll(':', '')}Z`, datestamp };
}

function headerEntries(headers: HeaderInput): [string, string][] {
  if (headers === null || headers === undefined) return [];
  if (Array.isArray(headers)) {
    return (headers as readonly (readonly [string, string])[]).map(([key, value]) => [key, value]);
  }
  return Object.entries(headers as Readonly<Record<string, string>>);
}

/**
 * `get_canonical_headers` (cloud_storage_google_utils.py:75-109): header
 * names are lowercased and stripped, values collapse their whitespace,
 * repeated names are joined with commas and the result is sorted by name.
 * The input is a name/value map or a list of pairs (duplicates allowed).
 */
export function getCanonicalHeaders(headers: HeaderInput): CanonicalHeaders {
  const normalized = new Map<string, string[]>();
  for (const [rawKey, rawValue] of headerEntries(headers)) {
    const key = rawKey.toLowerCase().trim();
    const value = rawValue.split(/\s+/).filter(Boolean).join(' ');
    normalized.set(key, [...(normalized.get(key) ?? []), value]);
  }
  const orderedHeaders = [...normalized.entries()]
    .map(([key, values]) => [key, values.join(',')] as const)
    .sort((left, right) => (left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0));
  return {
    canonicalHeaders: orderedHeaders.map(([key, value]) => `${key}:${value}`),
    orderedHeaders,
  };
}

function urlNetloc(url: string): string {
  return /^(?:[A-Za-z][A-Za-z0-9+.-]*:)?\/\/([^/?#]*)/.exec(url)?.[1] ?? '';
}

function pythonString(value: string | number): string {
  return typeof value === 'number' ? String(value) : value;
}

export interface SignedUrlV4Input {
  readonly signer: SignedUrlSigner;
  /** Already URL-encoded resource, typically `/bucket/path` (see storage-url). */
  readonly resource: string;
  readonly expiration: SignedUrlExpiration;
  readonly now: Date;
  readonly apiAccessEndpoint?: string;
  readonly method?: string;
  readonly contentMd5?: string | null;
  readonly contentType?: string | null;
  readonly responseType?: string | null;
  readonly responseDisposition?: string | null;
  readonly generation?: string | null;
  readonly headers?: HeaderInput;
  readonly queryParameters?: Readonly<Record<string, string | number | null | undefined>> | null;
}

/**
 * `generate_signed_url_v4` (cloud_storage_google_utils.py:112-290): builds
 * the canonical request, signs it with the supplied signer and returns the
 * signed URL. Unlike Odoo, the input headers and query parameters are not
 * mutated, and a non-ASCII canonical request is hashed as UTF-8 instead of
 * raising like Python's ASCII encoding.
 */
export function generateSignedUrlV4(input: SignedUrlV4Input): string {
  const expirationSeconds = getExpirationSecondsV4(input.expiration, input.now);
  const { timestamp: requestTimestamp, datestamp } = getV4NowDtstamps(input.now);
  const credentialScope = `${datestamp}/auto/storage/goog4_request`;
  const credential = `${input.signer.signerEmail}/${credentialScope}`;
  const apiAccessEndpoint = input.apiAccessEndpoint ?? GOOGLE_CLOUD_STORAGE_ENDPOINT;

  const headerMap = new Map<string, string>(headerEntries(input.headers));
  if (input.contentType !== null && input.contentType !== undefined) {
    headerMap.set('Content-Type', input.contentType);
  }
  if (input.contentMd5 !== null && input.contentMd5 !== undefined) {
    headerMap.set('Content-MD5', input.contentMd5);
  }
  if (![...headerMap.keys()].some((key) => key.toLowerCase() === 'host')) {
    headerMap.set('Host', urlNetloc(apiAccessEndpoint));
  }

  let method = input.method ?? 'GET';
  if (method.toUpperCase() === 'RESUMABLE') {
    method = 'POST';
    headerMap.set('x-goog-resumable', 'start');
  }

  const { canonicalHeaders, orderedHeaders } = getCanonicalHeaders([...headerMap.entries()]);
  const canonicalHeaderString = `${canonicalHeaders.join('\n')}\n`;
  const signedHeaders = orderedHeaders.map(([key]) => key).join(';');

  const queryParameters = new Map<string, string | number>();
  for (const [key, value] of Object.entries(input.queryParameters ?? {})) {
    queryParameters.set(key, value || '');
  }
  queryParameters.set('X-Goog-Algorithm', 'GOOG4-RSA-SHA256');
  queryParameters.set('X-Goog-Credential', credential);
  queryParameters.set('X-Goog-Date', requestTimestamp);
  queryParameters.set('X-Goog-Expires', expirationSeconds);
  queryParameters.set('X-Goog-SignedHeaders', signedHeaders);
  if (input.responseType !== null && input.responseType !== undefined) {
    queryParameters.set('response-content-type', input.responseType);
  }
  if (input.responseDisposition !== null && input.responseDisposition !== undefined) {
    queryParameters.set('response-content-disposition', input.responseDisposition);
  }
  if (input.generation !== null && input.generation !== undefined) {
    queryParameters.set('generation', input.generation);
  }
  const canonicalQueryString = [...queryParameters.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${pythonQuote(key, '')}=${pythonQuote(pythonString(value), '')}`)
    .join('&');

  const lowercasedHeaders = new Map(orderedHeaders);
  const payload = lowercasedHeaders.get('x-goog-content-sha256') ?? 'UNSIGNED-PAYLOAD';

  const canonicalRequest = [
    method,
    input.resource,
    canonicalQueryString,
    canonicalHeaderString,
    signedHeaders,
    payload,
  ].join('\n');
  const canonicalRequestHash = createHash('sha256').update(canonicalRequest, 'utf8').digest('hex');
  const stringToSign = [
    'GOOG4-RSA-SHA256',
    requestTimestamp,
    credentialScope,
    canonicalRequestHash,
  ].join('\n');

  const signature = [...input.signer.signBytes(new TextEncoder().encode(stringToSign))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `${apiAccessEndpoint}${input.resource}?${canonicalQueryString}&X-Goog-Signature=${signature}`;
}
