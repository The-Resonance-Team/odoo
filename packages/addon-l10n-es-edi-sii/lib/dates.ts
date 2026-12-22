/**
 * Date helpers used by the SII payloads.
 * Source: odoo/tools/date_utils.py:236-238 and l10n_es_edi_sii/models/account_move.py:472-478.
 */
import type { SiiDateLike } from './types';

/** Whether two Odoo dates are the same calendar day. */
export function sameSiiDay(a: SiiDateLike, b: SiiDateLike): boolean {
  const left = siiDateParts(a);
  const right = siiDateParts(b);
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

export interface SiiDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/**
 * Splits an Odoo date value. A string is read as ISO `YYYY-MM-DD`; a Date is
 * read in UTC so the result does not depend on the machine's timezone.
 */
export function siiDateParts(value: SiiDateLike): SiiDateParts {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) throw new Error(`Not an ISO date: ${value}`);
    return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  }
  return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
}

/** Odoo's `strftime('%d-%m-%Y')` for a date field. */
export function formatSiiDate(value: SiiDateLike): string {
  const { year, month, day } = siiDateParts(value);
  return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

/** Adds days to an Odoo date and returns the ISO `YYYY-MM-DD` string. */
export function addDays(value: SiiDateLike, days: number): string {
  const { year, month, day } = siiDateParts(value);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

/** `get_quarter_number` (odoo/tools/date_utils.py:236-238): the quarter, 1-4. */
export function getQuarterNumber(value: SiiDateLike): number {
  const { month } = siiDateParts(value);
  return Math.floor((month - 1) / 3) + 1;
}

/**
 * `_l10n_es_edi_get_period` (models/account_move.py:472-478): `<quarter>T`
 * when the company files quarterly VAT returns, `MM` (zero padded) otherwise.
 */
export function siiPeriod(
  value: SiiDateLike,
  returnPeriodicity?: 'monthly' | 'trimester' | null,
): string {
  if (returnPeriodicity === 'trimester') return `${getQuarterNumber(value)}T`;
  return String(siiDateParts(value).month).padStart(2, '0');
}
