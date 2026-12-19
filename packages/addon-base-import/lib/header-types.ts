// Guesses the possible field types of a column from its preview values.
// Used to filter the fuzzy mapping suggestions and to order the field
// dropdown of the import view.

import { checkPatterns, DATE_PATTERNS, TIME_PATTERNS, toRe } from './date-patterns';
import { removeCurrencySymbol } from './currency-symbol';
import type { DateParts, DateTimeParts } from './date-parts';

/** A preview cell: text from CSV, or a date object from a spreadsheet. */
export type ImportCell = string | DateParts | DateTimeParts | null | undefined;

/** Parsing options; Odoo mutates them while inferring formats and separators. */
export interface ImportOptions {
  date_format?: string;
  datetime_format?: string;
  float_thousand_separator?: string;
  float_decimal_separator?: string;
  [key: string]: unknown;
}

export interface HeaderTypesDeps {
  /** Whether a currency symbol exists (`res.currency` search in Odoo). */
  isKnownCurrency?: (symbol: string) => boolean;
  /** The user's date format from `res.lang` (`env.user.lang`). */
  userDateFormat?: string;
}

function isString(value: ImportCell): value is string {
  return typeof value === 'string';
}

function countOccurrences(value: string, search: string): number {
  return value.split(search).length - 1;
}

/** Python `str.isdigit`, for the ASCII and decimal-digit cases Odoo sees. */
function isDigit(value: string): boolean {
  return /^\p{Nd}+$/u.test(value);
}

/** Thrown where Odoo calls `float('a')` to abort the float attempt. */
class NotAFloat extends Error {}

/**
 * Returns the potential field types for one column, based on its preview
 * values, using Odoo's heuristics.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:677-767.
 */
export function extractHeaderTypes(
  previewValues: readonly ImportCell[],
  options: ImportOptions,
  deps: HeaderTypesDeps = {},
): string[] {
  const isKnownCurrency = deps.isKnownCurrency ?? (() => false);
  if (previewValues.every(isString)) {
    const stripped = previewValues.map((value) => value.trim());
    const values = new Set(stripped);
    if (values.size === 1 && values.has('')) return ['all'];

    if ([...values].every((value) => value.startsWith('__export__'))) {
      return ['id', 'many2many', 'many2one', 'one2many'];
    }

    if ([...values].filter((value) => value).every(isDigit)) {
      const fieldTypes = ['integer', 'float', 'monetary'];
      if ([...values].every((value) => ['0', '1', ''].includes(value))) fieldTypes.push('boolean');
      return fieldTypes;
    }

    if (stripped.every((value) => ['true', 'false', 't', 'f', ''].includes(value.toLowerCase()))) {
      return ['boolean'];
    }

    try {
      let thousandSeparator: string | undefined;
      let decimalSeparator: string | undefined;
      for (const rawValue of stripped) {
        let value = rawValue.trim();
        if (!value) continue;
        const withoutSymbol = removeCurrencySymbol(value, isKnownCurrency);
        value = withoutSymbol === false ? '' : withoutSymbol;
        if (!value) throw new NotAFloat();
        if (options.float_thousand_separator && options.float_decimal_separator) {
          if (options.float_decimal_separator === '.' && countOccurrences(value, '.') > 1) {
            throw new NotAFloat();
          }
          value = value
            .replaceAll(options.float_thousand_separator, '')
            .replaceAll(options.float_decimal_separator, '.');
        } else if (countOccurrences(value, '.') > 1) {
          options.float_thousand_separator = '.';
          options.float_decimal_separator = ',';
        } else if (countOccurrences(value, ',') > 1) {
          options.float_thousand_separator = ',';
          options.float_decimal_separator = '.';
        } else if (value.indexOf('.') > value.indexOf(',')) {
          thousandSeparator = ',';
          decimalSeparator = '.';
        } else if (value.indexOf(',') > value.indexOf('.')) {
          thousandSeparator = '.';
          decimalSeparator = ',';
        }
      }
      if (thousandSeparator && !options.float_decimal_separator) {
        options.float_thousand_separator = thousandSeparator;
        options.float_decimal_separator = decimalSeparator;
      }
      return ['float', 'monetary'];
    } catch (error) {
      if (!(error instanceof NotAFloat)) throw error;
    }
  }

  const results = tryMatchDateTime(previewValues, options, deps);
  if (results.length) return results;

  return ['text', 'char', 'binary', 'selection', 'html', 'tags'];
}

/**
 * Tries to match a date or datetime pattern on the preview values and stores
 * the matched format in the options.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:769-798.
 */
export function tryMatchDateTime(
  previewValues: readonly ImportCell[],
  options: ImportOptions,
  deps: HeaderTypesDeps = {},
): string[] {
  const datePatterns: string[] = options.date_format ? [options.date_format] : [];
  const userDateFormat = deps.userDateFormat;
  if (userDateFormat) {
    try {
      // Odoo only validates that every directive is known (to_re raises
      // KeyError otherwise); an invalid pattern is skipped.
      toRe(userDateFormat);
      datePatterns.push(userDateFormat);
    } catch {
      // Unknown directive: skip the user format.
    }
  }
  datePatterns.push(...DATE_PATTERNS);
  const dateMatch = checkPatterns(datePatterns, previewValues);
  if (dateMatch) {
    options.date_format = dateMatch;
    return ['date', 'datetime'];
  }

  const datetimePatterns: string[] = options.datetime_format ? [options.datetime_format] : [];
  for (const datePattern of datePatterns) {
    for (const timePattern of TIME_PATTERNS) {
      datetimePatterns.push(`${datePattern} ${timePattern}`);
    }
  }
  const datetimeMatch = checkPatterns(datetimePatterns, previewValues);
  if (datetimeMatch) {
    options.datetime_format = datetimeMatch;
    return ['datetime'];
  }
  return [];
}

/**
 * Extracts the header types of every column. Odoo returns a dict keyed by
 * (column index, header name) and caches repeated header names; the rewrite
 * returns one entry per column, which is what the mapping consumes.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:801-831.
 */
export function extractHeadersTypes(
  headers: readonly string[],
  preview: readonly (readonly ImportCell[])[],
  options: ImportOptions,
  deps: HeaderTypesDeps = {},
): string[][] {
  const cache = new Map<string, string[]>();
  return headers.map((headerName, columnIndex) => {
    const cached = cache.get(headerName);
    if (cached) return cached;
    const previewValues = preview.map((record) => record[columnIndex]);
    const types = extractHeaderTypes(previewValues, options, deps);
    cache.set(headerName, types);
    return types;
  });
}
