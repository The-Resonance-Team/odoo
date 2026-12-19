// The pure guards and decisions inside google.service._do_request.
//
// Source: addons/google_account/models/google_service.py (odoo-old 20.0 at
// 67611077d3ee) :107-162. The HTTP call, logging, JSON parsing and exception
// re-raise stay with the caller; these helpers decide what the call would do.

import { GOOGLE_API_BASE_URL, GOOGLE_TOKEN_ENDPOINT } from './google-service';
import { getUrlHost } from './url';

/**
 * The hosts the assertion at models/google_service.py:121-123 allows, derived
 * from GOOGLE_TOKEN_ENDPOINT and GOOGLE_API_BASE_URL as Odoo derives them.
 */
export const ALLOWED_GOOGLE_REQUEST_HOSTS: readonly string[] = [
  getUrlHost(GOOGLE_TOKEN_ENDPOINT),
  getUrlHost(GOOGLE_API_BASE_URL),
].filter((host): host is string => host !== null);

/**
 * Port of the assertion at models/google_service.py:121-123: the host of
 * `preuri + uri` must be the token endpoint host or the API base host. The
 * caller asserts on the result; the default preuri is the API base URL.
 */
export function isAllowedGoogleRequestUrl(
  uri: string,
  preuri: string = GOOGLE_API_BASE_URL,
): boolean {
  const host = getUrlHost(preuri + uri);
  return host !== null && ALLOWED_GOOGLE_REQUEST_HOSTS.includes(host);
}

/**
 * Port of the client_secret masking at models/google_service.py:125-131: a
 * string of parameters is parsed as JSON first, and only the first four
 * characters of the secret survive, followed by twelve 'x'.
 */
export function redactParamsForLog(
  params: Record<string, unknown> | string | null | undefined,
): Record<string, unknown> {
  let logParams: Record<string, unknown>;
  if (typeof params === 'string') {
    const parsed: unknown = JSON.parse(params);
    // Python: json.loads(params) or {}.
    logParams = parsed ? (parsed as Record<string, unknown>) : {};
  } else {
    logParams = { ...(params ?? {}) };
  }
  if (logParams.client_secret) {
    logParams.client_secret = `${String(logParams.client_secret).slice(0, 4)}${'x'.repeat(12)}`;
  }
  return logParams;
}

export type RequestMethodKind = 'query' | 'form';

/**
 * Port of the method branch at models/google_service.py:137-142: GET and
 * DELETE send the parameters in the query string, POST, PATCH and PUT send
 * them as the form body. Returns null for any other method.
 */
export function classifyRequestMethod(method: string): RequestMethodKind | null {
  const upper = method.toUpperCase();
  if (upper === 'GET' || upper === 'DELETE') return 'query';
  if (upper === 'POST' || upper === 'PATCH' || upper === 'PUT') return 'form';
  return null;
}

/**
 * The English message raised for an unsupported method
 * (models/google_service.py:142); the caller raises it as Odoo's Exception.
 */
export function unsupportedMethodMessage(method: string): string {
  return `Method not supported [${method}] not in [GET, POST, PUT, PATCH or DELETE]!`;
}

/**
 * Port of the successful response decision at models/google_service.py:143-149:
 * a 204 has no body and becomes False, every other status keeps the parsed
 * JSON body.
 */
export function interpretGoogleResponse(statusCode: number, body: unknown): unknown | false {
  return statusCode === 204 ? false : body;
}

export type GoogleHttpErrorDecision =
  | { handled: true; status: number; response: '' }
  | { handled: false };

/**
 * Port of the HTTPError branch at models/google_service.py:155-161: a 204 or
 * 404 is turned into an empty response, any other error is logged and raised.
 * The caller re-raises when `handled` is false.
 */
export function interpretGoogleHttpError(statusCode: number): GoogleHttpErrorDecision {
  if (statusCode === 204 || statusCode === 404) {
    return { handled: true, status: statusCode, response: '' };
  }
  return { handled: false };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const HTTP_DATE_RE =
  /^(?:mon|tue|wed|thu|fri|sat|sun), (\d{1,2}) ([a-z]{3}) (\d{4}) (\d{1,2}):(\d{1,2}):(\d{1,2}) (gmt|utc)$/i;

/**
 * Port of the Date-header parsing at models/google_service.py:151-154: parse
 * "%a, %d %b %Y %H:%M:%S %Z" and keep `fallback` (the request start time)
 * when the header is missing or invalid. The pinned Linux checkout knows the
 * GMT and UTC zone names; PST/CEST and numeric offsets are rejected there, so
 * they are rejected here too. Python's strptime ignores the weekday value and
 * rejects out-of-range dates; the UTC component comparison does the same.
 */
export function parseGoogleResponseDate(
  dateHeader: string | null | undefined,
  fallback: Date,
): Date {
  const match = HTTP_DATE_RE.exec(dateHeader ?? '');
  if (!match) return fallback;
  const [, day, monthName, year, hour, minute, second] = match;
  const month = MONTHS.indexOf(monthName.toLowerCase());
  if (month < 0) return fallback;
  const parts = [Number(year), month, Number(day), Number(hour), Number(minute), Number(second)];
  const date = new Date(0);
  date.setUTCFullYear(parts[0], parts[1], parts[2]);
  date.setUTCHours(parts[3], parts[4], parts[5], 0);
  const parsed = [
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
  ];
  return parsed.every((value, index) => value === parts[index]) ? date : fallback;
}
