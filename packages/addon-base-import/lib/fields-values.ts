// Conversion of one imported cell to the value a field write expects, from
// `ir.fields.converter` (the pure converters).

import { zonedTimeToUtc, dateFromString, datetimeFromString, strftime } from './date-format';
import { DATETIME_FORMAT, DATE_FORMAT, type DateTimeParts } from './date-parts';
import { formatImportError, ImportConversionError, ImportWarning } from './import-error';
import { StrptimeError } from './strptime';

/** A selection entry: technical value and label. */
export interface SelectionItem {
  value: string;
  label: string;
}

/** Issues a converter can report: an error (ValueError) or a warning. */
export type ConversionIssue = ImportConversionError | ImportWarning;

export type ConversionResult<T> = [T, ConversionIssue[]];

export interface FieldValueOptions {
  /** Translations of 'true', 'yes', 'false' and 'no' for the boolean converter. */
  booleanTranslations?: (source: string) => readonly string[];
  /** Translations of a selection label. */
  selectionTranslations?: (label: string) => readonly string[];
  /** The user-language selection description, when the field selection is callable. */
  descriptionSelection?: readonly SelectionItem[];
  importSkipRecords?: readonly string[];
  importSetEmptyFields?: readonly string[];
  /** The user time zone applied to imported datetimes (env.tz). */
  timeZone?: string;
}

/** Python `int` for the string forms Odoo imports; null when it raises. */
export function pythonInt(value: string): number | null {
  const text = value.trim();
  if (!/^[+-]?[0-9](?:_?[0-9])*$/.test(text)) return null;
  return Number(BigInt(text.replaceAll('_', '')));
}

/**
 * Converts a boolean cell. Unknown values are kept as true with an error, and
 * skipped records return null.
 *
 * Odoo 20 source: odoo/addons/base/models/ir_fields.py:322-351.
 */
export function strToBoolean(
  fieldName: string,
  value: string,
  options: FieldValueOptions = {},
): ConversionResult<boolean | null> {
  const lower = value.toLowerCase();
  const translations = options.booleanTranslations ?? (() => []);
  const trues = new Set(
    ['1', 'true', 'yes', ...translations('true'), ...translations('yes')].map((item) =>
      item.toLowerCase(),
    ),
  );
  if (trues.has(lower)) return [true, []];

  const falses = new Set(
    ['', '0', 'false', 'no', ...translations('false'), ...translations('no')].map((item) =>
      item.toLowerCase(),
    ),
  );
  if (falses.has(lower)) return [false, []];

  if (options.importSkipRecords?.includes(fieldName)) return [null, []];

  return [
    true,
    [
      formatImportError("Unknown value '%s' for boolean field '%%(field)s'", value, {
        moreinfo: "Use '1' for yes and '0' for no",
      }),
    ],
  ];
}

/**
 * Odoo 20 source: ir_fields.py:353-362.
 */
export function strToInteger(fieldName: string, value: string): ConversionResult<number> {
  const parsed = pythonInt(value);
  if (parsed === null) {
    throw formatImportError("'%s' does not seem to be an integer for field '%%(field)s'", value);
  }
  return [parsed, []];
}

/**
 * Odoo 20 source: ir_fields.py:364-375 (also used for monetary fields).
 */
export function strToFloat(fieldName: string, value: string): ConversionResult<number> {
  const text = value.trim();
  let parsed = Number(text);
  if (/^[+-]?inf(inity)?$/i.test(text))
    parsed = text.startsWith('-') ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
  else if (/^[+-]?nan$/i.test(text)) parsed = Number.NaN;
  if (Number.isNaN(parsed) && !/^[+-]?nan$/i.test(text)) {
    throw formatImportError("'%s' does not seem to be a number for field '%%(field)s'", value);
  }
  return [parsed, []];
}

/**
 * Odoo 20 source: ir_fields.py:209-214.
 */
export function strToJson(fieldName: string, value: string): ConversionResult<unknown> {
  try {
    return [JSON.parse(value), []];
  } catch {
    throw formatImportError("'%s' does not seem to be a valid JSON for field '%%(field)s'", value);
  }
}

/**
 * Odoo 20 source: ir_fields.py:377-394.
 */
export function strToDate(fieldName: string, value: string): ConversionResult<string> {
  try {
    const parsed = dateFromString(value);
    return [
      strftime(
        {
          ...(parsed as { year: number; month: number; day: number }),
          hour: 0,
          minute: 0,
          second: 0,
          microsecond: 0,
        },
        DATE_FORMAT,
      ),
      [],
    ];
  } catch (error) {
    if (error instanceof StrptimeError) {
      throw formatImportError(
        "'%s' does not seem to be a valid date for field '%%(field)s'",
        value,
        {
          moreinfo: "Use the format '2012-12-31'",
        },
      );
    }
    throw error;
  }
}

/**
 * Converts the cell to a naive datetime, then applies the user time zone and
 * returns the UTC value.
 *
 * Odoo 20 source: ir_fields.py:396-415.
 */
export function strToDatetime(
  fieldName: string,
  value: string,
  options: FieldValueOptions = {},
): ConversionResult<string> {
  let parsed;
  try {
    parsed = datetimeFromString(value);
  } catch (error) {
    if (error instanceof StrptimeError) {
      throw formatImportError(
        "'%s' does not seem to be a valid datetime for field '%%(field)s'",
        value,
        {
          moreinfo: "Use the format '2012-12-31 23:59:59'",
        },
      );
    }
    throw error;
  }
  const utc = zonedTimeToUtc(parsed as DateTimeParts, options.timeZone ?? 'UTC');
  return [strftime(utc, DATETIME_FORMAT), []];
}

/**
 * Converts a selection cell: matches the technical value or any label
 * (case-insensitively), then the skip/empty options, then raises.
 *
 * Odoo 20 source: ir_fields.py:434-489.
 */
export function strToSelection(
  fieldName: string,
  value: string,
  selection: readonly SelectionItem[],
  options: FieldValueOptions = {},
): ConversionResult<string | false | null> {
  const lower = value.toLowerCase();
  for (const item of selection) {
    let labels: string[];
    if (options.descriptionSelection) {
      labels = [item.label];
      const described = options.descriptionSelection.find((entry) => entry.value === item.value);
      if (described) labels.push(described.label);
    } else {
      labels = [item.label, ...(options.selectionTranslations?.(item.label) ?? [])];
    }
    if (
      lower === String(item.value).toLowerCase() ||
      labels.some((label) => lower === label.toLowerCase())
    ) {
      return [item.value, []];
    }
  }
  if (options.importSkipRecords?.includes(fieldName)) return [null, []];
  if (options.importSetEmptyFields?.includes(fieldName)) return [false, []];
  throw formatImportError("Value '%s' not found in selection field '%%(field)s'", value, {
    moreinfo: selection
      .filter((item) => item.label || item.value)
      .map((item) => item.label || String(item.value)),
  });
}
