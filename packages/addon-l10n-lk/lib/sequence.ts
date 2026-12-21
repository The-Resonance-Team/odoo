// Pure port of the Sri Lanka tax-invoice sequence format from l10n_lk.
// Source: odoo-old/addons/l10n_lk/models/account_move.py:13-34, 40-51,
// 54-65, 164-180, 182-188. Database lookups and ORM constraints stay with the
// caller; this module only decides strings and booleans.

/** Month abbreviations, hardcoded like Odoo (strftime('%b') is locale-dependent). */
export const LK_MONTH_ABBR: Readonly<Record<number, string>> = Object.freeze({
  1: 'JAN',
  2: 'FEB',
  3: 'MAR',
  4: 'APR',
  5: 'MAY',
  6: 'JUN',
  7: 'JUL',
  8: 'AUG',
  9: 'SEP',
  10: 'OCT',
  11: 'NOV',
  12: 'DEC',
});

export const LK_MONTH_BY_ABBR: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(Object.entries(LK_MONTH_ABBR).map(([month, abbr]) => [abbr, Number(month)])),
);

/**
 * YYMMM_QQQQ_XXXXX: account_move.py:29-31, translated from Python named-group
 * syntax to JavaScript's.
 */
export const LK_TAX_INVOICE_REGEX =
  /^(?<year>\d{2})(?<month_abbr>[A-Z]{3})_(?<journal_code>[A-Za-z0-9]{1,15})_(?<seq>\d+)(?<suffix>\D*?)$/;

/** account_move.py:33. */
export const LK_TAX_INVOICE_FORMAT =
  '{year:0{year_length}d}{month_abbr}_{journal_code}_{seq:0{seq_length}d}{suffix}';

/** account_move.py:34. */
export const LK_TAX_INVOICE_MAX_LENGTH = 40;

export interface LkTaxInvoiceMatch {
  readonly year: string;
  readonly monthAbbr: string;
  readonly journalCode: string;
  readonly seq: string;
  readonly suffix: string;
}

/** LK_TAX_INVOICE_REGEX.match(name or ''): null when the name is not an LK name. */
export function matchLkTaxInvoice(name: string | null | undefined): LkTaxInvoiceMatch | null {
  const match = LK_TAX_INVOICE_REGEX.exec(name ?? '');
  if (!match?.groups) {
    return null;
  }
  return {
    year: match.groups.year as string,
    monthAbbr: match.groups.month_abbr as string,
    journalCode: match.groups.journal_code as string,
    seq: match.groups.seq as string,
    suffix: match.groups.suffix as string,
  };
}

/**
 * _lk_sql_seq_regex (account_move.py:40-51): the PSQL-safe pattern. Odoo's
 * _make_regex_non_capturing (sequence_mixin.py:230-244) turns named groups into
 * non-capturing groups, and the lazy suffix quantifier becomes greedy because
 * both match the same names at the end of the string.
 */
export function lkSqlSeqRegex(): string {
  return LK_TAX_INVOICE_REGEX.source.replace(/\?<\w+>/g, '?:').replace(/\\D\*\?/g, '\\D*');
}

/**
 * _constrains_l10n_lk_sequence_length (account_move.py:54-65): the UserError
 * message when an LK-sequenced invoice name exceeds 40 characters, else null.
 * Odoo raises; the caller decides.
 */
export function checkLkSequenceLength(
  name: string | null | undefined,
  usesLkSequence: boolean,
): string | null {
  if (!usesLkSequence || !name || name.length <= LK_TAX_INVOICE_MAX_LENGTH) {
    return null;
  }
  return `Invoice number exceeds ${LK_TAX_INVOICE_MAX_LENGTH} characters: ${name}`;
}

export interface LkMoveDateInput {
  readonly date?: string | null;
  readonly invoiceDate?: string | null;
  readonly today: string;
}

export interface LkMoveDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse a YYYY-MM-DD date; Odoo's fields.Date values are already dates. */
export function parseLkDate(value: string): LkMoveDate {
  const match = ISO_DATE.exec(value);
  if (!match) {
    throw new Error(`invalid date ${JSON.stringify(value)}, expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`invalid date ${JSON.stringify(value)}`);
  }
  return { year, month, day };
}

/** date or invoice_date or context today, as in account_move.py:185. */
export function lkMoveDate(input: LkMoveDateInput): LkMoveDate {
  return parseLkDate(input.date || input.invoiceDate || input.today);
}

/**
 * _get_starting_sequence (account_move.py:182-188) for an LK-sequenced move:
 * YYMMM_QQQQ_00000, e.g. 26MAY_BRN01_00000.
 */
export function lkStartingSequence(journalCode: string, input: LkMoveDateInput): string {
  const moveDate = lkMoveDate(input);
  const year = String(moveDate.year % 100).padStart(2, '0');
  return `${year}${LK_MONTH_ABBR[moveDate.month]}_${journalCode}_00000`;
}

/** _truncate_year_to_length (sequence_mixin.py:136-137). */
export function truncateLkYear(year: number, length: number): number {
  return year % 10 ** length;
}

/**
 * _sequence_matches_date (account_move.py:164-180) for a move where
 * useLkTaxInvoiceSequence is true: true/false when the LK override decides,
 * null when Odoo would call super(). A missing date returns true; an unknown
 * month abbreviation or a non-LK name defers to the standard implementation.
 */
export function lkSequenceMatchesDate(
  name: string | null | undefined,
  date: string | null | undefined,
): boolean | null {
  const match = matchLkTaxInvoice(name);
  if (!match) {
    return null;
  }
  if (!date) {
    return true;
  }
  const moveDate = parseLkDate(date);
  const month = LK_MONTH_BY_ABBR[match.monthAbbr];
  if (!month) {
    return null;
  }
  const year = Number(match.year);
  const expectedYear = truncateLkYear(moveDate.year, match.year.length);
  return year === expectedYear && month === moveDate.month;
}
