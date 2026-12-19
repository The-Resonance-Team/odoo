// The pure part of ir.http's reCAPTCHA verification: the siteverify payload,
// the Google response classification and the transport outcome mapping.
// Source: odoo-old/addons/google_recaptcha/models/ir_http.py (pinned
// 67611077d3ee), lines 62-120. The HTTP request itself is the caller's.

import { resolveRecaptchaMinScore } from './recaptcha-config';

/**
 * The result vocabulary of _verify_recaptcha_token (ir_http.py:68-77).
 */
export type RecaptchaVerificationResult =
  | 'is_human'
  | 'is_bot'
  | 'no_secret'
  | 'wrong_action'
  | 'wrong_token'
  | 'wrong_secret'
  | 'timeout'
  | 'bad_request';

/** The POST body built for https://www.recaptcha.net/recaptcha/api/siteverify. */
export interface RecaptchaVerifyPayload {
  readonly secret: string;
  readonly response: string | null;
  readonly remoteip: string | null;
}

/**
 * The siteverify request data (ir_http.py:84-88). Odoo passes the request
 * token, which may be False, and the remote address, which may be None; the
 * HTTP layer decides how those are encoded. The two-second timeout is the
 * caller's.
 */
export function buildRecaptchaVerifyPayload(
  privateKey: string,
  token: string | null | undefined,
  ipAddr: string | null | undefined,
): RecaptchaVerifyPayload {
  return {
    secret: privateKey,
    response: token ?? null,
    remoteip: ipAddr ?? null,
  };
}

/**
 * What the caller's HTTP transport produced: a response body, a timeout, or
 * any other failure (connection error, malformed body, ...).
 */
export type RecaptchaVerifyTransport =
  | { readonly kind: 'response'; readonly body: string }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'failure' };

/** The parameters the classification reads. */
export interface RecaptchaVerifyOptions {
  readonly action?: string | null;
  readonly minScore?: number | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Python's result['key']: a missing key is an error, not undefined. */
function requireKey(value: unknown, key: string): unknown {
  if (!isRecord(value) || !(key in value)) {
    throw new Error(`missing key "${key}"`);
  }
  return value[key];
}

function pythonTypeName(value: unknown): string {
  if (value === null) return 'NoneType';
  if (Array.isArray(value)) return 'list';
  return typeof value;
}

/**
 * Python's `score < min_score`: numbers and booleans compare, anything else
 * raises TypeError like CPython (ir_http.py:101, outside the try block).
 */
function compareScore(score: unknown, minScore: number): boolean {
  if (typeof score === 'number') return score < minScore;
  if (typeof score === 'boolean') return (score ? 1 : 0) < minScore;
  throw new TypeError(
    `'<' not supported between instances of '${pythonTypeName(score)}' and 'float'`,
  );
}

/**
 * Classify the parsed siteverify JSON (ir_http.py:90-120). `success` is
 * required; when an action is expected its `action` key is required too, and
 * a missing key is 'bad_request' as Odoo's KeyError is caught there. A
 * missing score is Python's False, so it is below any positive minimum. A
 * present but non-numeric score raises TypeError like Python because Odoo's
 * comparison sits outside the try block. Unknown error codes fall through to
 * 'is_bot'.
 */
export function classifyRecaptchaResponse(
  response: unknown,
  options: RecaptchaVerifyOptions = {},
): RecaptchaVerificationResult {
  const action = options.action ?? null;
  const minScore = resolveRecaptchaMinScore(options.minScore);

  let success: unknown;
  let responseAction: unknown;
  try {
    success = requireKey(response, 'success');
    responseAction = success && action ? requireKey(response, 'action') : success && action;
  } catch {
    return 'bad_request';
  }

  if (success) {
    const score = isRecord(response) && 'score' in response ? response['score'] : false;
    if (compareScore(score, minScore)) {
      return 'is_bot';
    }
    if (responseAction && responseAction !== action) {
      return 'wrong_action';
    }
    return 'is_human';
  }

  const errors = isRecord(response) && 'error-codes' in response ? response['error-codes'] : [];
  // Python iterates whatever the value is: a string by character, None with
  // a TypeError. A for..of loop has the same shape.
  for (const error of errors as Iterable<unknown>) {
    if (error === 'missing-input-secret' || error === 'invalid-input-secret') {
      return 'wrong_secret';
    }
    if (error === 'missing-input-response' || error === 'invalid-input-response') {
      return 'wrong_token';
    }
    if (error === 'timeout-or-duplicate') {
      return 'timeout';
    }
    if (error === 'bad-request') {
      return 'bad_request';
    }
  }
  return 'is_bot';
}

/**
 * Map the transport outcome to a result (ir_http.py:83-97): a timeout is
 * 'timeout', any other failure or an unparsable body is 'bad_request', and a
 * parsed body is classified.
 */
export function classifyRecaptchaVerifyOutcome(
  outcome: RecaptchaVerifyTransport,
  options: RecaptchaVerifyOptions = {},
): RecaptchaVerificationResult {
  if (outcome.kind === 'timeout') {
    return 'timeout';
  }
  if (outcome.kind === 'failure') {
    return 'bad_request';
  }
  let response: unknown;
  try {
    response = JSON.parse(outcome.body);
  } catch {
    return 'bad_request';
  }
  return classifyRecaptchaResponse(response, options);
}

/** The configuration and request values _verify_recaptcha_token reads. */
export interface RecaptchaVerifyInput {
  readonly privateKey?: string | null;
  readonly token?: string | null;
  readonly ipAddr?: string | null;
  readonly action?: string | null;
  readonly minScore?: number | null;
}

/** Performs the siteverify call; supplied by the caller. */
export type RecaptchaVerifyCall = (payload: RecaptchaVerifyPayload) => RecaptchaVerifyTransport;

/**
 * _verify_recaptcha_token (ir_http.py:62-120) with the network call behind
 * `call`: no private key is 'no_secret' without any call, otherwise the
 * payload is sent and the outcome classified with the configured minimum
 * score (default 0.7) and the expected action.
 */
export function verifyRecaptchaToken(
  input: RecaptchaVerifyInput,
  call: RecaptchaVerifyCall,
): RecaptchaVerificationResult {
  const privateKey = input.privateKey ?? '';
  if (!privateKey) {
    return 'no_secret';
  }
  const payload = buildRecaptchaVerifyPayload(privateKey, input.token, input.ipAddr);
  return classifyRecaptchaVerifyOutcome(call(payload), {
    action: input.action,
    minScore: input.minScore,
  });
}
