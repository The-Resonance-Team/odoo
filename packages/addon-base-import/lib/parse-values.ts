// Per-column value parsing before loading: floats with inferred separators,
// dates/datetimes with the file or server format, and date-like objects.

import { removeCurrencySymbol } from './currency-symbol';
import type { ImportCell, ImportOptions } from './header-types';
import { ImportValidationError } from './import-error';
import { dateFromString, datetimeFromString, strftime } from './date-format';
import { isDateParts, isDateTimeParts, type DateTimeParts } from './date-parts';
import { StrptimeError, strptime } from './strptime';

/** Server defaults (odoo.tools.DEFAULT_SERVER_DATE/DATETIME_FORMAT). */
const DEFAULT_SERVER_DATE_FORMAT = '%Y-%m-%d';
const DEFAULT_SERVER_DATETIME_FORMAT = '%Y-%m-%d %H:%M:%S';

/** A mutable data matrix; the parsers replace cells in place. */
export type DataMatrix = ImportCell[][];

function unicodeCategoryNotNumber(character: string): boolean {
  return !/\p{Nd}/u.test(character) && !/\p{Sc}/u.test(character);
}

/**
 * Infers the thousand and decimal separators of a number: if two distinct
 * non-numeric characters appear and the last one appears once, the
 * former/duplicated one is the grouping separator and the latter the decimal
 * one. Otherwise the options (or ' ' and '.') are used.
 *
 * Odoo 20 source: base_import.py:1358-1385.
 */
export function inferSeparators(value: string, options: ImportOptions): [string, string] {
  const nonNumber: string[] = [];
  for (const character of value) {
    if ('()-+'.includes(character)) continue;
    if (unicodeCategoryNotNumber(character)) nonNumber.push(character);
  }
  const counts = new Map<string, number>();
  for (const character of nonNumber) counts.set(character, (counts.get(character) ?? 0) + 1);

  if (counts.size === 2 && counts.get(nonNumber[nonNumber.length - 1]) === 1) {
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([character]) => character) as [string, string];
  }
  return [
    (options.float_thousand_separator as string | undefined) ?? ' ',
    (options.float_decimal_separator as string | undefined) ?? '.',
  ];
}

/**
 * Port of `'{:f}'.format(value)`, used to normalize scientific notation.
 */
function formatFixed(value: number): string {
  return value.toFixed(6);
}

export interface ParseValuesDeps {
  isKnownCurrency?: (symbol: string) => boolean;
}

/**
 * Normalizes the float column of the data: strips the currency symbol, the
 * thousand separator, and turns the decimal separator into '.'. Raises on a
 * value that is not a number.
 *
 * Odoo 20 source: base_import.py:1336-1356.
 */
export function parseFloatFromData(
  data: string[][],
  index: number,
  name: string,
  options: ImportOptions,
  deps: ParseValuesDeps = {},
): void {
  for (const line of data) {
    line[index] = line[index].trim();
    if (!line[index]) continue;
    let [thousandSeparator, decimalSeparator] = inferSeparators(line[index], options);
    if (line[index].includes('E') || line[index].includes('e')) {
      const tmpValue = line[index].replaceAll(thousandSeparator, '.');
      try {
        const parsed = Number(tmpValue);
        if (!Number.isFinite(parsed)) throw new Error('invalid float');
        line[index] = formatFixed(parsed);
        thousandSeparator = ' ';
      } catch {
        // keep the original value
      }
    }
    line[index] = line[index].replaceAll(thousandSeparator, '').replaceAll(decimalSeparator, '.');
    const oldValue = line[index];
    const withoutSymbol = removeCurrencySymbol(line[index], deps.isKnownCurrency);
    line[index] = withoutSymbol === false ? '' : withoutSymbol;
    if (withoutSymbol === false) {
      throw new ImportValidationError(
        `Column ${name} contains incorrect values (value: ${oldValue})`,
        { field: name },
      );
    }
  }
}

/**
 * Parses the date/datetime column of the data with the file format when set,
 * falling back to the server format. Datetime values are first tried as a
 * datetime, then as a date.
 *
 * Odoo 20 source: base_import.py:1442-1472.
 */
export function parseDateFromData(
  data: DataMatrix,
  index: number,
  name: string,
  fieldType: 'date' | 'datetime',
  options: ImportOptions,
): void {
  const dateFormat = (options.date_format as string | undefined) || DEFAULT_SERVER_DATE_FORMAT;
  const datetimeFormat =
    (options.datetime_format as string | undefined) || DEFAULT_SERVER_DATETIME_FORMAT;
  data.forEach((line, num) => {
    const value = line[index];
    if (!value || isDateParts(value)) return;
    if (typeof value !== 'string') {
      throw new ImportValidationError(
        `Error Parsing Date [${name}:L${num + 1}]: '${typeof value}' object has no attribute 'strip'`,
        { field: name, fieldType },
      );
    }
    const text = value.trim();
    try {
      if (datetimeFormat && fieldType === 'datetime') {
        try {
          line[index] = strftime(strptime(text, datetimeFormat), DEFAULT_SERVER_DATETIME_FORMAT);
          return;
        } catch (error) {
          if (!(error instanceof StrptimeError)) throw error;
        }
      }
      line[index] = strftime(strptime(text, dateFormat), DEFAULT_SERVER_DATE_FORMAT);
    } catch (error) {
      if (error instanceof StrptimeError) {
        throw new ImportValidationError(
          `Column ${name} contains incorrect values. Error in line ${num + 1}: ${error.message}`,
          { field: name, fieldType },
        );
      }
      throw new ImportValidationError(
        `Error Parsing Date [${name}:L${num + 1}]: ${error instanceof Error ? error.message : String(error)}`,
        { field: name, fieldType },
      );
    }
  });
}

/**
 * Formats a date/datetime object with the options format (or the server
 * default) and optionally trims the result.
 *
 * Odoo 20 source: base_import.py:1520-1529.
 */
export function stringifyDateLikeObjects(
  data: unknown,
  options: ImportOptions,
  trim = false,
): unknown {
  let result: unknown = data;
  if (isDateTimeParts(data)) {
    result = strftime(
      data as DateTimeParts,
      (options.datetime_format as string | undefined) ?? DEFAULT_SERVER_DATETIME_FORMAT,
    );
  } else if (isDateParts(data)) {
    result = strftime(
      { ...(data as DateTimeParts), hour: 0, minute: 0, second: 0, microsecond: 0 },
      (options.date_format as string | undefined) ?? DEFAULT_SERVER_DATE_FORMAT,
    );
  }
  return trim && typeof result === 'string' ? result.trim() : result;
}

/** Port of `fields.Date.toString` for the parse helpers above. */
export function dateToString(value: { year: number; month: number; day: number }): string {
  return strftime(
    { ...value, hour: 0, minute: 0, second: 0, microsecond: 0 },
    DEFAULT_SERVER_DATE_FORMAT,
  );
}

/** Port of `fields.Datetime.toString`. */
export function datetimeToString(value: DateTimeParts): string {
  return strftime(value, DEFAULT_SERVER_DATETIME_FORMAT);
}

export { dateFromString, datetimeFromString };
