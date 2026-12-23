/**
 * Pure row formatting of the French FEC export
 * (odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py).
 *
 * The wizard builds each row with a Python `csv.writer` (delimiter '|',
 * lineterminator '\r\n', :121-125), formats amounts with PostgreSQL
 * `to_char(amount, '000000000000000D99')` (:64-65, :172-173, :248-249,
 * :329-330), sanitizes text with `replace(x, '|', '/')` and
 * `REGEXP_REPLACE(x, '[\t\r\n]', ' ', 'g')` (:286-291, :328) and drops the
 * final CRLF (:360-380). These helpers reproduce those transformations
 * without the SQL.
 */

/** The 18 FEC columns, in order (wizard:100-119). */
export const FEC_HEADER = [
  'JournalCode',
  'JournalLib',
  'EcritureNum',
  'EcritureDate',
  'CompteNum',
  'CompteLib',
  'CompAuxNum',
  'CompAuxLib',
  'PieceRef',
  'PieceDate',
  'EcritureLib',
  'Debit',
  'Credit',
  'EcritureLet',
  'DateLet',
  'ValidDate',
  'Montantdevise',
  'Idevise',
] as const;

/** A FEC cell: the wizard's SQL yields text, with nulls for missing values. */
export type FecCell = string | number | bigint | null | undefined;

/**
 * One row of the Python `csv.writer(buf, delimiter='|', lineterminator='\r\n')`
 * (wizard:121-125). QUOTE_MINIMAL quotes a cell containing the delimiter, the
 * quote character or a character of the line terminator; embedded quotes are
 * doubled. Nulls become empty cells.
 */
export function formatFecRow(cells: readonly FecCell[]): string {
  const rendered = cells.map((cell) => {
    const text = cell === null || cell === undefined ? '' : String(cell);
    return /[|"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  });
  return `${rendered.join('|')}\r\n`;
}

/**
 * PostgreSQL `to_char(amount, '000000000000000D99')` followed by
 * `replace(..., '.', ',')`: a sign character (' ' for positive, '-' for
 * negative), 15 zero-padded integer digits, a comma and 2 decimals, rounded
 * half away from zero.
 *
 * Above 15 integer digits PostgreSQL's rendering is not modelled (see the
 * ledger); this function does not truncate and returns every digit.
 */
export function formatFecAmount(amount: number): string {
  const sign = amount < 0 ? '-' : ' ';
  const cents = roundAbsCents(Math.abs(amount));
  const integer = (cents / 100n).toString().padStart(15, '0');
  const decimals = (cents % 100n).toString().padStart(2, '0');
  return `${sign}${integer},${decimals}`;
}

/** Round to cents, half away from zero, from the decimal representation. */
function roundAbsCents(value: number): bigint {
  let text = value.toString();
  if (text.includes('e')) {
    // No exact decimal expansion exists for such a double; keep every digit
    // toLocaleString offers (the ledger marks these values unknown).
    text = value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
  }
  const [integerPart = '0', fractionPart = ''] = text.split('.');
  const fraction = fractionPart.padEnd(3, '0');
  let cents = BigInt(`${integerPart}${fraction.slice(0, 2)}`);
  if (fraction[2]! >= '5') cents += 1n;
  return cents;
}

/**
 * The Debit/Credit pair of a balance (wizard:64-65, :172-173): the side of the
 * sign is formatted, the other side is '0,00'; a zero balance is '0,00' on
 * both sides.
 */
export function fecDebitCredit(balance: number): { debit: string; credit: string } {
  return {
    debit: balance <= 0 ? '0,00' : formatFecAmount(balance),
    credit: balance >= 0 ? '0,00' : formatFecAmount(-balance),
  };
}

/**
 * The Debit/Credit pair of one move line (wizard:329-330): a zero value is
 * '0,00', any other value is formatted.
 */
export function fecLineDebitCredit(
  debit: number,
  credit: number,
): {
  debit: string;
  credit: string;
} {
  return {
    debit: debit === 0 ? '0,00' : formatFecAmount(debit),
    credit: credit === 0 ? '0,00' : formatFecAmount(credit),
  };
}

/**
 * How the wizard treats tabs, CR and LF after replacing '|':
 * - 'space': `REGEXP_REPLACE(x, '[\t\r\n]', ' ', 'g')` (wizard:286-291, :328)
 * - 'remove': `replace(x, '\t', '')` on an initial-balance account name (:166)
 * - 'none': only `replace(x, '|', '/')` (:242, :244)
 */
export type FecControlChars = 'space' | 'remove' | 'none';

/**
 * `replace(x, '|', '/')` plus the requested control-character treatment.
 * Null becomes the empty string.
 */
export function sanitizeFecText(
  value: string | null | undefined,
  controlChars: FecControlChars = 'space',
): string {
  const piped = (value ?? '').replace(/\|/g, '/');
  if (controlChars === 'remove') return piped.replace(/\t/g, '');
  if (controlChars === 'space') return piped.replace(/[\t\r\n]/g, ' ');
  return piped;
}

/** `TO_CHAR(date, 'YYYYMMDD')` (wizard:289, :309, :332-333). */
export function fecDate(value: string): string {
  return value.slice(0, 10).replace(/-/g, '');
}

/** `TO_CHAR(COALESCE(invoice_date, date), 'YYYYMMDD')` (wizard:309). */
export function fecPieceDate(invoiceDate: string | null | undefined, moveDate: string): string {
  return fecDate(invoiceDate ?? moveDate);
}

/**
 * The initial-balance partner auxiliary number (wizard:243):
 * `COALESCE(NULLIF(replace(ref, '|', '/'), ''), id::text)`.
 */
export function fecInitialPartnerAuxNumber(
  ref: string | null | undefined,
  id: number | bigint,
): string {
  const replaced = (ref ?? '').replace(/\|/g, '/');
  return replaced === '' ? String(id) : replaced;
}

/**
 * The move-line partner auxiliary number (wizard:292-300): empty unless the
 * account is receivable or payable; then the pipe-replaced reference, or the
 * partner id when that reference is empty.
 */
export function fecLinePartnerAuxNumber(
  accountType: string,
  ref: string | null | undefined,
  id: number | bigint,
): string {
  if (accountType !== 'asset_receivable' && accountType !== 'liability_payable') return '';
  const replaced = (ref ?? '').replace(/\|/g, '/');
  return replaced === '' ? String(id) : replaced;
}

/** The move-line partner auxiliary label (wizard:301-304). */
export function fecLinePartnerAuxLabel(
  accountType: string,
  name: string | null | undefined,
): string {
  if (accountType !== 'asset_receivable' && accountType !== 'liability_payable') return '';
  return sanitizeFecText(name);
}

/** `PieceRef`: '-' when the move reference is empty, else the sanitized ref (wizard:305-308). */
export function fecPieceRef(ref: string | null | undefined): string {
  if (ref === null || ref === undefined || ref === '') return '-';
  return sanitizeFecText(ref);
}

/** Python's `BTRIM(value, ' \t\n\r')` (wizard:312). */
export function btrimFecChars(value: string): string {
  return value.replace(/^[ \t\n\r]+/, '').replace(/[ \t\n\r]+$/, '');
}

/**
 * `EcritureLib` (wizard:310-328):
 * - the line name when its BTRIM is not null,
 * - else for receivable/payable: `CONCAT_WS(' - ', partner.name, COALESCE(ref, move.name))`,
 * - else `COALESCE(move.ref, move.name)`,
 * then the pipe/control-character sanitization.
 */
export function fecMoveLineLabel(input: {
  readonly lineName: string | null | undefined;
  readonly accountType: string;
  readonly partnerName: string | null | undefined;
  readonly moveRef: string | null | undefined;
  readonly moveName: string | null | undefined;
}): string {
  let label: string | null;
  if (
    input.lineName !== null &&
    input.lineName !== undefined &&
    btrimFecChars(input.lineName) !== ''
  ) {
    label = input.lineName;
  } else if (
    input.accountType === 'asset_receivable' ||
    input.accountType === 'liability_payable'
  ) {
    const parts = [
      nullIfEmpty(input.partnerName),
      nullIfEmpty(input.moveRef) ?? input.moveName ?? null,
    ];
    label = parts.filter((part): part is string => part !== null).join(' - ');
  } else {
    label = nullIfEmpty(input.moveRef) ?? input.moveName ?? null;
  }
  return sanitizeFecText(label);
}

function nullIfEmpty(value: string | null | undefined): string | null {
  return value === null || value === undefined || value === '' ? null : value;
}

/**
 * `remove_trailing_newline` (wizard:360-380): every row but the last is
 * yielded unchanged, the last loses its final two characters (the CRLF).
 */
export function removeTrailingNewline(rows: readonly string[]): string[] {
  if (rows.length === 0) return [];
  const result = [...rows];
  const last = result[result.length - 1]!;
  result[result.length - 1] = last.slice(0, -2);
  return result;
}
