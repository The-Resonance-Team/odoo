// Pure parts of `payment.provider` in Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/models/payment_provider.py
// (pinned 67611077d3ee). HTTP requests, ORM records and the clock stay with
// the caller: dates are passed in and secrets are plain strings.

import { createHmac } from 'node:crypto';

import { DEFAULT_PAYMENT_METHOD_CODES, LIVE_API_URL, PROVIDER_CODE, TEST_API_URL } from './const';

/** `_worldline_get_api_url`: the API host for the provider's state. */
export function getApiUrl(isLive: boolean): string {
  return isLive ? LIVE_API_URL : TEST_API_URL;
}

// wsgiref.handlers.format_date_time uses time.gmtime and English names.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/**
 * `wsgiref.handlers.format_date_time` (locale-independent RFC 1123), as used
 * by `_build_request_headers`: `Fri, 25 Dec 2026 01:07:00 GMT`.
 */
export function formatDateRfc1123(date: Date): string {
  const weekday = WEEKDAYS[date.getUTCDay()];
  const month = MONTHS[date.getUTCMonth()];
  return (
    `${weekday}, ${pad(date.getUTCDate())} ${month} ${pad(date.getUTCFullYear(), 4)} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} GMT`
  );
}

export interface SignatureInput {
  readonly method: string;
  readonly endpoint: string;
  readonly contentType: string;
  readonly date: Date;
  readonly pspid: string;
  readonly apiSecret: string;
  readonly idempotencyKey?: string | null;
}

/**
 * `_worldline_calculate_signature`: HMAC-SHA256 of the signing string, base64.
 * The signing order is method, content type, date, custom headers, endpoint.
 */
export function calculateSignature(input: SignatureInput): string {
  const values = [input.method, input.contentType, formatDateRfc1123(input.date)];
  if (input.idempotencyKey) {
    values.push(`x-gcs-idempotence-key:${input.idempotencyKey}`);
  }
  values.push(`/v2/${input.pspid}/${input.endpoint}`);
  const signingString = `${values.join('\n')}\n`;
  return createHmac('sha256', input.apiSecret).update(signingString).digest('base64');
}

export interface RequestHeadersInput {
  readonly method: string;
  readonly endpoint: string;
  readonly date: Date;
  readonly pspid: string;
  readonly apiKey: string;
  readonly apiSecret: string;
  readonly idempotencyKey?: string | null;
}

/** `_build_request_headers`: the Authorization, Date and Content-Type headers. */
export function buildRequestHeaders(input: RequestHeadersInput): Record<string, string> {
  const contentType = input.method === 'POST' ? 'application/json; charset=utf-8' : '';
  const signature = calculateSignature({ ...input, contentType });
  const headers: Record<string, string> = {
    Authorization: `GCS v1HMAC:${input.apiKey}:${signature}`,
    Date: formatDateRfc1123(input.date),
    'Content-Type': contentType,
  };
  if (input.method === 'POST' && input.idempotencyKey) {
    headers['X-GCS-Idempotence-Key'] = input.idempotencyKey;
  }
  return headers;
}

/** `_build_request_url`: the versioned API URL for the endpoint. */
export function buildRequestUrl(apiUrl: string, pspid: string, endpoint: string): string {
  return `${apiUrl}/v2/${pspid}/${endpoint}`;
}

export interface WorldlineErrorResponse {
  readonly errors?: readonly { readonly message?: string | null }[] | null;
}

/** `_parse_response_error`: the Worldline error messages, comma-joined. */
export function parseResponseError(response: WorldlineErrorResponse): string {
  return (response.errors ?? []).map((error) => error.message ?? '').join(', ');
}

/**
 * `_get_default_payment_method_codes`: the primary methods for the provider.
 * Non-Worldline providers delegate to the base implementation (empty here).
 */
export function getDefaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> {
  return providerCode === PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : new Set();
}

export interface FeatureSupport {
  readonly support_tokenization?: boolean;
}

/**
 * `_compute_feature_support_fields`: Worldline supports tokenization. Other
 * providers keep their own compute (an empty result means "no change").
 */
export function getFeatureSupport(providerCode: string): FeatureSupport {
  return providerCode === PROVIDER_CODE ? { support_tokenization: true } : {};
}
