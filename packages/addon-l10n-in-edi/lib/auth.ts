// Pure port of the e-invoice token decisions.
// Source: odoo-old/addons/l10n_in_edi/models/res_company.py:34-80
// (Odoo 20 @ 67611077d3ee).

/** Odoo Datetime values are naive UTC strings 'YYYY-MM-DD HH:MM:SS'. */
const ODOO_DATETIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/;

function parseOdooDatetime(value: string): Date | null {
  const match = ODOO_DATETIME.exec(value);
  if (!match) return null;
  return new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6]),
    ),
  );
}

function asDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  return parseOdooDatetime(value);
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function formatOdooDatetime(value: Date): string {
  return `${value.getUTCFullYear()}-${twoDigits(value.getUTCMonth() + 1)}-${twoDigits(value.getUTCDate())} ${twoDigits(value.getUTCHours())}:${twoDigits(value.getUTCMinutes())}:${twoDigits(value.getUTCSeconds())}`;
}

/**
 * `_l10n_in_edi_token_is_valid` (res_company.py:34-36): a token exists and its
 * validity is in the future. Odoo would raise on a missing validity date; the
 * port treats it as invalid.
 */
export function tokenIsValid(input: {
  readonly token: string | null;
  readonly validity: string | Date | null;
  readonly now: Date;
}): boolean {
  if (!input.token || input.validity === null) return false;
  const validity = asDate(input.validity);
  return validity !== null && validity.getTime() > input.now.getTime();
}

export type TokenDecision = 'reuse' | 'authenticate' | 'missing';

/**
 * `_l10n_in_edi_get_token` (res_company.py:38-45): reuse a valid token,
 * authenticate when a username and password exist, otherwise no token.
 */
export function tokenDecision(input: {
  readonly username: string | null;
  readonly password: string | null;
  readonly token: string | null;
  readonly validity: string | Date | null;
  readonly now: Date;
}): TokenDecision {
  if (input.username && tokenIsValid(input)) return 'reuse';
  if (input.username && input.password) return 'authenticate';
  return 'missing';
}

/**
 * `_l10n_in_edi_authenticate` (res_company.py:47-80): the API returns
 * `TokenExpiry` in Indian standard time (UTC+05:30); Odoo interprets the naive
 * value as Asia/Kolkata and stores the UTC datetime. India has no DST, so the
 * fixed offset is exact.
 */
export function tokenExpiryToUtc(tokenExpiry: string | Date): string {
  const local = asDate(tokenExpiry);
  if (local === null) throw new RangeError('invalid TokenExpiry');
  return formatOdooDatetime(new Date(local.getTime() - (5 * 60 + 30) * 60 * 1000));
}

/** The authenticate request parameters (res_company.py:49-53). */
export function authenticateParams(input: {
  readonly username: string | null;
  readonly password: string | null;
  readonly gstin: string | null;
}): Record<string, string | null> {
  return { username: input.username, password: input.password, gstin: input.gstin };
}
