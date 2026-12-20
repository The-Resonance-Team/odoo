/**
 * FEC file formatting primitives.
 *
 * Ported from addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py
 * (Odoo 20): the `csv.writer` row encoding (:121-125), the PostgreSQL
 * `to_char(..., '000000000000000D99')` amount text (:64-65, :172-173, :248-249,
 * :329-330, :336), the Debit/Credit CASE expressions and the SQL label
 * sanitization (:166, :242, :286-338).
 *
 * The numbers below were verified against PostgreSQL 16's to_char:
 *   to_char(3000, ...)            -> ' 000000000003000.00'
 *   to_char(0, ...)               -> ' 000000000000000.00'
 *   to_char(-1000, ...)           -> '-000000000001000.00'
 *   to_char(0.005, ...)           -> ' 000000000000000.01'
 *   to_char(1234567890123456, ...) -> ' ###############.##'
 * Odoo then replaces '.' with ','.
 */

/** PostgreSQL's overflow fill for a 15-digit integer part. */
export const FEC_AMOUNT_OVERFLOW = '###############.##';

function roundToCents(value: number): { negative: boolean; cents: bigint } {
  if (!Number.isFinite(value)) throw new RangeError(`not a finite FEC amount: ${value}`);
  const negative = value < 0;
  const abs = Math.abs(value);
  const text = abs.toString();
  if (text.includes('e') || text.includes('E')) {
    return { negative, cents: BigInt(Math.round(abs * 100)) };
  }
  const [intPart = '0', rawFraction = ''] = text.split('.');
  const fraction = `${rawFraction}000`;
  let cents = BigInt(intPart) * 100n + BigInt(fraction.slice(0, 2));
  if (Number(fraction[2]) >= 5) cents += 1n;
  return { negative: cents === 0n ? false : negative, cents };
}

/**
 * `replace(to_char(value, '000000000000000D99'), '.', ',')`: one sign
 * character (space for positive, `-` for negative), 15 zero-padded integer
 * digits, a comma and two decimals; overflow for 16 integer digits.
 */
export function formatFecAmount(value: number): string {
  const { negative, cents } = roundToCents(value);
  const digits = cents.toString().padStart(2, '0');
  const integer = digits.slice(0, -2);
  const decimals = digits.slice(-2);
  if (integer.length > 15) return FEC_AMOUNT_OVERFLOW.replace('.', ',');
  return `${negative ? '-' : ' '}${integer.padStart(15, '0')},${decimals}`;
}

/** The Debit/Credit pair of an aggregated balance (:64-65, :172-173, :248-249). */
export function fecBalanceAmounts(balance: number): { debit: string; credit: string } {
  return {
    debit: balance <= 0 ? '0,00' : formatFecAmount(balance),
    credit: balance >= 0 ? '0,00' : formatFecAmount(-balance),
  };
}

/** The Debit/Credit pair of one move line (:329-330). */
export function fecLineAmounts(debit: number, credit: number): { debit: string; credit: string } {
  return {
    debit: debit === 0 ? '0,00' : formatFecAmount(debit),
    credit: credit === 0 ? '0,00' : formatFecAmount(credit),
  };
}

/** Montantdevise: empty for null/zero, otherwise the amount text (:334-337). */
export function fecCurrencyAmount(amount: number | null | undefined): string {
  return amount === null || amount === undefined || amount === 0 ? '' : formatFecAmount(amount);
}

/**
 * Python `csv.writer(delimiter='|', lineterminator='\r\n')` QUOTE_MINIMAL
 * output for one row: quote a field containing `|`, `"`, `\r` or `\n`, double
 * the quote character, and end the row with CRLF.
 */
export function formatFecRow(values: readonly (string | number | null | undefined)[]): string {
  const cells = values.map((value) => {
    if (value === null || value === undefined) return '';
    const field = String(value);
    if (/[|"\r\n]/.test(field)) return `"${field.replace(/"/g, '""')}"`;
    return field;
  });
  return `${cells.join('|')}\r\n`;
}

/**
 * `remove_trailing_newline` (:360-378): every row keeps its CRLF except the
 * last, whose final two characters are removed. An empty stream stays empty.
 */
export function removeTrailingNewline(rows: readonly string[]): string[] {
  if (rows.length === 0) return [];
  const result = [...rows];
  const last = result[result.length - 1] as string;
  result[result.length - 1] = last.slice(0, -2);
  return result;
}

/** `REGEXP_REPLACE(replace(value, '|', '/'), '[\t\r\n]', ' ', 'g')` (:286-338). */
export function sanitizeFecField(value: string): string {
  return value.replace(/\|/g, '/').replace(/[\t\r\n]/g, ' ');
}

/** Initial-balance account label: `replace(replace(name, '|', '/'), '\t', '')` (:166). */
export function sanitizeFecAccountLabel(value: string): string {
  return value.replace(/\|/g, '/').replace(/\t/g, '');
}

/** Partner auxiliary label: `replace(name, '|', '/')` only (:244, :296). */
export function sanitizeFecPartnerName(value: string): string {
  return value.replace(/\|/g, '/');
}
