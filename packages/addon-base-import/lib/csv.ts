// The pure part of `_read_csv`: CSV row parsing, separator guessing, quoting
// validation and empty-row filtering. Decoding (chardet, BOM handling) is file
// IO and stays with the caller.

import { ImportValidationError } from './import-error';

/** Candidate separators, in Odoo's order. base_import.py:645. */
export const CSV_SEPARATOR_CANDIDATES = [',', ';', '\t', ' ', '|', '\u001f'] as const;

/** One-character check counting code points, like Python len(). */
function characterCount(value: string): number {
  return Array.from(value).length;
}

/**
 * Minimal Python-csv-compatible reader: a quote starts a field only at the
 * beginning of that field, doubled quotes escape a quote, newlines inside
 * quotes are kept, and \r\n / \r are normalized to \n first (io.StringIO
 * universal newlines).
 */
export function parseCsvRows(text: string, delimiter: string, quotechar: string): string[][] {
  if (characterCount(delimiter) !== 1)
    throw new TypeError('"delimiter" must be a 1-character string');
  if (characterCount(quotechar) !== 1)
    throw new TypeError('quotechar must be a 1-character string');
  const normalized = text.replace(/\r\n?/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStartedWithQuote = false;
  let index = 0;
  const pushField = () => {
    row.push(field);
    field = '';
    fieldStartedWithQuote = false;
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  while (index < normalized.length) {
    const char = normalized[index];
    if (inQuotes) {
      if (char === quotechar) {
        if (normalized[index + 1] === quotechar) {
          field += quotechar;
          index += 2;
          continue;
        }
        inQuotes = false;
        index += 1;
        continue;
      }
      field += char;
      index += 1;
      continue;
    }
    if (char === quotechar && field === '' && !fieldStartedWithQuote) {
      inQuotes = true;
      fieldStartedWithQuote = true;
      index += 1;
      continue;
    }
    if (char === delimiter) {
      pushField();
      index += 1;
      continue;
    }
    if (char === '\n') {
      if (!row.length && field === '') rows.push([]);
      else pushRow();
      index += 1;
      continue;
    }
    field += char;
    index += 1;
  }
  if (field !== '' || row.length || fieldStartedWithQuote) pushRow();
  return rows;
}

/**
 * Guesses the separator: the first candidate for which every row has the same
 * width and is at least two columns wide. Falls back to ','.
 *
 * Odoo 20 source: base_import.py:640-658.
 */
export function guessCsvSeparator(text: string, quoting: string): string {
  for (const candidate of CSV_SEPARATOR_CANDIDATES) {
    const rows = parseCsvRows(text, candidate, quoting);
    let width: number | null = null;
    let consistent = true;
    for (const row of rows) {
      if (width === null) width = row.length;
      if (row.length === 1 || row.length !== width) {
        consistent = false;
        break;
      }
    }
    if (consistent) return candidate;
  }
  return ',';
}

/**
 * Odoo 20 source: base_import.py:660-661.
 */
export function validateQuoting(quoting: string): void {
  if (characterCount(quoting) !== 1) {
    throw new ImportValidationError(
      'Error while importing records: Text Delimiter should be a single character.',
    );
  }
}

/**
 * Keeps the rows that have at least one non blank cell.
 *
 * Odoo 20 source: base_import.py:663-671.
 */
export function filterCsvRows(rows: readonly (readonly string[])[]): string[][] {
  return rows.filter((row) => row.some((cell) => cell.trim())).map((row) => [...row]);
}

export interface CsvReadOptions {
  separator?: string;
  quoting: string;
  [key: string]: unknown;
}

export interface CsvReadResult {
  fileLength: number;
  rows: string[][];
}

/**
 * Reads decoded CSV text: guesses and stores the separator when missing,
 * validates the quoting, and returns the file length and non-empty rows.
 *
 * Odoo 20 source: base_import.py:609-674 (from line 640, after decoding).
 */
export function readCsv(text: string, options: CsvReadOptions): CsvReadResult {
  const separator = options.separator || guessCsvSeparator(text, options.quoting);
  if (!options.separator) options.separator = separator;
  validateQuoting(options.quoting);
  const rows = filterCsvRows(parseCsvRows(text, separator, options.quoting));
  return { fileLength: rows.length, rows };
}
