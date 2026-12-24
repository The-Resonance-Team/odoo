// Iyzico request signing (HMAC-SHA256) and request headers/URL.
//
// Source: odoo-old/addons/payment_iyzico/models/payment_provider.py
// (_build_request_url, _build_request_headers, _iyzico_calculate_signature)
// Odoo 20 @ 67611077d3ee. The key id/secret are plain values; recordsets and
// ORM fields stay in the caller.
//
// See https://docs.iyzico.com/en/getting-started/preliminaries/authentication/hmacsha256-auth

import { createHmac } from 'node:crypto';

import { pythonJsonDumps } from './json';
import { joinUrl } from './url';

/** string.ascii_letters + string.digits, in Python's order. */
export const RANDOM_KEY_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * The 8-character random key of the authorization header. The random source
 * is injected: it must return a number in [0, 1), like Python's
 * random.SystemRandom().random(). Odoo draws 8 characters from the alphabet.
 */
export function generateRandomKey(random: () => number, length = 8): string {
  let key = '';
  for (let index = 0; index < length; index += 1) {
    const position = Math.min(
      Math.floor(random() * RANDOM_KEY_ALPHABET.length),
      RANDOM_KEY_ALPHABET.length - 1,
    );
    key += RANDOM_KEY_ALPHABET[position];
  }
  return key;
}

export interface SignatureInput {
  /** payment.provider.iyzico_key_secret. */
  readonly keySecret: string;
  /** The endpoint of the API to reach with the request. */
  readonly endpoint: string;
  /** The request payload, serialized like Python json.dumps. */
  readonly payload: unknown;
  /** The random key of the request. */
  readonly randomString: string;
}

/**
 * _iyzico_calculate_signature: hex HMAC-SHA256 over
 * '{random}/{endpoint}{json.dumps(payload)}', keyed by the secret.
 */
export function calculateSignature(input: SignatureInput): string {
  const payloadString = pythonJsonDumps(input.payload);
  const dataString = `${input.randomString}/${input.endpoint}${payloadString}`;
  return createHmac('sha256', input.keySecret).update(dataString, 'utf8').digest('hex');
}

export interface RequestHeadersInput extends SignatureInput {
  /** payment.provider.iyzico_key_id. */
  readonly keyId: string;
}

/** The two headers Odoo returns for an Iyzico request. */
export interface IyzicoRequestHeaders {
  readonly Authorization: string;
  readonly 'x-iyzi-rnd': string;
}

/**
 * _build_request_headers: the signature is wrapped as
 * 'apiKey:{id}&randomKey:{random}&signature:{sig}', base64-encoded and prefixed
 * with 'IYZWSv2 '; the random key is echoed in x-iyzi-rnd.
 */
export function buildRequestHeaders(input: RequestHeadersInput): IyzicoRequestHeaders {
  const signature = calculateSignature(input);
  const authorizationParams = [
    `apiKey:${input.keyId}`,
    `randomKey:${input.randomString}`,
    `signature:${signature}`,
  ];
  const hashBase64 = Buffer.from(authorizationParams.join('&'), 'utf8').toString('base64');
  return {
    Authorization: `IYZWSv2 ${hashBase64}`,
    'x-iyzi-rnd': input.randomString,
  };
}

/** _build_request_url: the live or sandbox API host, joined with the endpoint. */
export function buildRequestUrl(endpoint: string, isLive: boolean): string {
  const apiUrl = isLive ? 'https://api.iyzipay.com' : 'https://sandbox-api.iyzipay.com';
  return joinUrl(apiUrl, endpoint);
}
