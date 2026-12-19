// The pure decisions of `parse_preview`: header/language splitting, mapping
// matches, advanced-mode detection, column examples and batch management.
// Reading the file and building the fields tree stay with the caller.

import { extractHeadersTypes, type ImportCell, type ImportOptions } from './header-types';
import { fixImportExportIdPaths } from './field-paths';
import { getMappingSuggestions, type FieldStringLookup, type ImportField } from './mapping';
import { ImportValidationError } from './import-error';
import { strftime } from './date-format';
import { isDateParts, isDateTimeParts, type DateParts, type DateTimeParts } from './date-parts';

/** Separates a header from its translation language. base_import.py:51. */
export const LANGUAGE_SEPARATOR = '@';

export interface PreviewInput {
  /** All rows of the file, headers included. */
  dataRows: readonly (readonly ImportCell[])[];
  options: ImportOptions;
  /** Number of preview rows to generate. */
  count?: number;
  /** Length reported by the file reader; defaults to the number of rows. */
  fileLength?: number;
}

export interface PreviewDeps {
  fieldsTree: readonly ImportField[];
  /** Previous column-to-field mappings from `base_import.mapping`. */
  savedMappings?: Readonly<Record<string, string>>;
  getFieldStringEn?: FieldStringLookup;
  isKnownCurrency?: (symbol: string) => boolean;
  userDateFormat?: string;
}

export interface PreviewPlan {
  fields: readonly ImportField[];
  matches: Record<number, string[]> | false;
  languages: (string | null)[] | false;
  headers: string[] | false;
  headerTypes: string[][] | false;
  preview: string[][];
  options: ImportOptions;
  advancedMode: boolean | undefined;
  batch: boolean;
  numRows: number;
}

export interface PreviewError {
  error: string;
  preview: null;
}

export type PreviewResult = PreviewPlan | PreviewError;

/** Python truthiness for the option values. */
function truthy(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return Boolean(value);
}

function exampleOf(value: ImportCell, options: ImportOptions): string | null {
  if (typeof value === 'string' && value) {
    return value.slice(0, 50) + (value.length > 50 ? '...' : '');
  }
  const dateTime: DateTimeParts | null = isDateTimeParts(value) ? value : null;
  if (dateTime) {
    return strftime(dateTime, options.datetime_format ?? '%Y-%m-%d %H:%M:%S');
  }
  const date: DateParts | null = isDateParts(value) ? value : null;
  if (date) {
    const parts = { ...date, hour: 0, minute: 0, second: 0, microsecond: 0 };
    return strftime(parts, options.date_format ?? '%Y-%m-%d');
  }
  return null;
}

/**
 * Generates the preview plan: header types, matches, advanced mode, examples
 * and batch flag. The `debug` flag of the Odoo result (group check) is out of
 * scope, and the error preview bytes are not read.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:1081-1223.
 */
export function planPreview(input: PreviewInput, deps: PreviewDeps): PreviewResult {
  const count = input.count ?? 10;
  const options = input.options;
  const dataRows = input.dataRows;
  const fileLength = input.fileLength ?? dataRows.length;
  try {
    if (fileLength <= 0) {
      throw new ImportValidationError('Import file has no content or is corrupt');
    }
    const languages: (string | null)[] = [];
    let preview = dataRows.slice(0, count);
    let headers: string[] = [];
    let originalHeaders: string[] = [];
    let headerTypes: string[][] = [];

    if (truthy(options.has_headers) && preview.length) {
      originalHeaders = [...(preview[0] as readonly string[])];
      preview = preview.slice(1);
      for (const header of originalHeaders) {
        const [base, language] = splitHeader(header);
        headers.push(base);
        languages.push(language);
      }
      headerTypes = extractHeadersTypes(headers, preview, options, {
        isKnownCurrency: deps.isKnownCurrency,
        userDateFormat: deps.userDateFormat,
      });
    }

    let matches: Record<number, string[]> = {};
    if (truthy(options.keep_matches) && truthy(options.fields)) {
      const fields = options.fields as readonly (string | false)[];
      fields.forEach((match, index) => {
        if (match) matches[index] = match.split('/');
      });
    } else if (truthy(options.has_headers)) {
      const suggestions = getMappingSuggestions(
        headers,
        headerTypes,
        deps.fieldsTree,
        deps.savedMappings ?? {},
        deps.getFieldStringEn,
      );
      suggestions.forEach((suggestion, index) => {
        if (suggestion) matches[index] = suggestion.fieldPath;
      });
      // Re-pair the missing translation matches on the base header name.
      originalHeaders.forEach((header, index) => {
        if (matches[index] !== undefined || !header.includes(LANGUAGE_SEPARATOR)) return;
        const baseName = header.split(LANGUAGE_SEPARATOR)[0];
        for (const [otherIndex, otherHeader] of originalHeaders.entries()) {
          if (
            matches[otherIndex] !== undefined &&
            index !== otherIndex &&
            baseName === otherHeader.split(LANGUAGE_SEPARATOR)[0]
          ) {
            matches[index] = matches[otherIndex];
            break;
          }
        }
      });
    }

    let advancedMode: boolean | undefined;
    if (truthy(options.keep_matches)) {
      advancedMode = options.advanced as boolean | undefined;
    } else {
      const hasRelationalHeader = headers.some(
        (column) => fixImportExportIdPaths(column).length > 1,
      );
      const hasRelationalMatch = Object.values(matches).some((match) => match.length > 1);
      advancedMode = hasRelationalHeader || hasRelationalMatch;
    }

    const columnExamples: string[][] = [];
    const firstRow = preview[0] ?? [];
    for (let columnIndex = 0; columnIndex < firstRow.length; columnIndex += 1) {
      const values: string[] = [];
      for (const record of preview) {
        const example = exampleOf(record[columnIndex], options);
        if (example !== null) values.push(example);
        if (values.length === 5) break;
      }
      columnExamples.push(values.length ? values : ['']);
    }

    let batch = false;
    const batchCutoff = options.limit as number | undefined;
    if (batchCutoff) {
      if (count > batchCutoff) batch = preview.length > batchCutoff;
      else batch = dataRows.length > batchCutoff - count;
    }

    return {
      fields: deps.fieldsTree,
      matches: Object.keys(matches).length ? matches : false,
      languages: languages.length ? languages : false,
      headers: originalHeaders.length ? originalHeaders : false,
      headerTypes: headerTypes.length ? headerTypes : false,
      preview: columnExamples,
      options,
      advancedMode,
      batch,
      numRows: dataRows.length,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error), preview: null };
  }
}

/** Splits `name@fr` into its header name and language. base_import.py:1133-1141. */
export function splitHeader(header: string): [string, string | null] {
  const index = header.indexOf(LANGUAGE_SEPARATOR);
  if (index < 0) return [header, null];
  return [header.slice(0, index), header.slice(index + 1)];
}
