import type { PlVerificationStatus } from './payment-check';

/**
 * Pure parts of the Polish bank-account verification API handling
 * (models/bank_account_verification.py:217-260).
 *
 * The HTTP request itself (_make_request :264-281) stays out of scope: this
 * module handles the body the API returned (_handle_response :283-292) and
 * maps it to verification statuses.
 */

/** One subject of an entry: the account numbers linked to the VAT number. */
export interface PlVerificationApiSubject {
  readonly accountNumbers?: readonly string[] | null;
}

/** One entry of the government API result. */
export interface PlVerificationApiEntry {
  readonly identifier?: string | null;
  readonly error?: { readonly code?: string | null } | null;
  readonly subjects?: readonly PlVerificationApiSubject[] | null;
}

/** The `result` object of the government API response. */
export interface PlVerificationApiResult {
  readonly requestId?: string | null;
  readonly requestDateTime?: string | null;
  readonly entries?: readonly PlVerificationApiEntry[] | null;
}

/** An entry whose outcome is already decided, before bank matching. */
export interface PlDecidedVerificationEntry {
  readonly kind: 'decided';
  readonly identifier: string | null;
  readonly status: Extract<PlVerificationStatus, 'not_found_partner' | 'error' | 'invalid'>;
}

/** A subject entry: each partner bank is valid or invalid by account match. */
export interface PlSubjectVerificationEntry {
  readonly kind: 'subject';
  readonly identifier: string | null;
  readonly accountNumbers: readonly string[];
}

export type PlParsedVerificationEntry = PlDecidedVerificationEntry | PlSubjectVerificationEntry;

export interface PlParsedVerificationResponse {
  readonly requestId: string;
  /** The request timestamp converted from Europe/Warsaw wall time to UTC. */
  readonly timestamp: Date;
  readonly entries: readonly PlParsedVerificationEntry[];
}

export type PlVerificationParseResult =
  | { readonly ok: true; readonly response: PlParsedVerificationResponse }
  | {
      readonly ok: false;
      readonly reason: 'invalid_json' | 'missing_key' | 'invalid_date';
    };

/**
 * Odoo's two-step prefix removal, `value.removeprefix('pl').removeprefix('PL')`
 * (bank_account_verification.py:182, :225): each prefix is removed at most
 * once, in that order, and case-sensitively.
 */
export function stripPlPrefix(value: string): string {
  let result = value;
  if (result.startsWith('pl')) result = result.slice(2);
  if (result.startsWith('PL')) result = result.slice(2);
  return result;
}

const WARSAW_TIME_ZONE = 'Europe/Warsaw';

function warsawOffsetMilliseconds(instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: WARSAW_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const part = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const wallAsUtc = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return wallAsUtc - instant.getTime();
}

/**
 * bank_account_verification.py:225-229: the API sends "%d-%m-%Y %H:%M:%S" in
 * Europe/Warsaw and Odoo stores it in UTC (naive). Returns null when the text
 * does not match that format. Ambiguous DST wall times are not defined by the
 * Odoo source either (zoneinfo's default fold applies there).
 */
export function warsawWallTimeToUtc(value: string): Date | null {
  const match = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const wall = Date.UTC(
    Number(match[3]),
    Number(match[2]) - 1,
    Number(match[1]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6]),
  );
  let instant = wall;
  for (let index = 0; index < 3; index += 1) {
    const next = wall - warsawOffsetMilliseconds(new Date(instant));
    if (next === instant) break;
    instant = next;
  }
  return new Date(instant);
}

/**
 * bank_account_verification.py:209-214 maps an error code to a status:
 * WL-113 (incorrect format) and WL-115 (VAT not found) mean the partner was
 * not found; every other code is an error.
 */
export function statusForErrorCode(code: string | null | undefined): 'not_found_partner' | 'error' {
  return code === 'WL-113' || code === 'WL-115' ? 'not_found_partner' : 'error';
}

/**
 * bank_account_verification.py:196-237: read the result's request id and
 * timestamp, then classify each entry. An entry with an error is decided; an
 * entry without subjects is invalid (code 200 but subject null or empty);
 * otherwise the first subject's account numbers are kept for bank matching.
 *
 * Odoo only catches KeyError and json.JSONDecodeError here (:234-237); a
 * malformed date (ValueError) or a missing entries list (TypeError) escapes.
 * This port reports those payloads as ok:false instead of raising, and keeps
 * every normal status unchanged.
 */
export function parseVerificationResponse(content: string): PlVerificationParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }
  if (typeof raw !== 'object' || raw === null || !('result' in raw)) {
    return { ok: false, reason: 'missing_key' };
  }
  const result = (raw as { result: PlVerificationApiResult }).result;
  if (
    !result ||
    typeof result.requestId !== 'string' ||
    typeof result.requestDateTime !== 'string'
  ) {
    return { ok: false, reason: 'missing_key' };
  }
  const timestamp = warsawWallTimeToUtc(result.requestDateTime);
  if (!timestamp) return { ok: false, reason: 'invalid_date' };
  const entries: PlParsedVerificationEntry[] = [];
  for (const entry of result.entries ?? []) {
    const identifier = entry.identifier ?? null;
    if (entry.error) {
      entries.push({ kind: 'decided', identifier, status: statusForErrorCode(entry.error.code) });
      continue;
    }
    const subject = entry.subjects?.[0];
    if (!subject) {
      entries.push({ kind: 'decided', identifier, status: 'invalid' });
      continue;
    }
    entries.push({
      kind: 'subject',
      identifier,
      accountNumbers: [...(subject.accountNumbers ?? [])],
    });
  }
  return { ok: true, response: { requestId: result.requestId, timestamp, entries } };
}

/**
 * bank_account_verification.py:221-226: for a subject entry every bank account
 * of the partner gets valid when its (PL-prefix-stripped) number is listed by
 * the API, invalid otherwise.
 */
export function entryStatusForBank(
  entry: PlParsedVerificationEntry,
  sanitizedAccountNumber: string,
): PlVerificationStatus {
  if (entry.kind === 'decided') return entry.status;
  return entry.accountNumbers.includes(stripPlPrefix(sanitizedAccountNumber)) ? 'valid' : 'invalid';
}

/**
 * bank_account_verification.py:283-292 (_handle_response): a 200 body is
 * returned as text, any other status raises. Odoo calls
 * response.raise_for_status(), a requests.HTTPError; this port throws a plain
 * Error carrying the status code.
 */
export function handleVerificationResponse(statusCode: number, content: string): string {
  if (statusCode === 200) return content;
  throw new Error(`bank verification API answered HTTP ${statusCode}`);
}
