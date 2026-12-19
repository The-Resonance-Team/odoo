// Turns the raw file matrix and the column-to-field mapping into the
// fields list and data matrix that `Model.load` consumes.

import { formatPercent, ImportValidationError } from './import-error';
import type { ImportCell } from './header-types';

/** A raw cell value coming from the file reader. */
export type ImportValue = ImportCell;

/** A translated field value: language -> list of values, or joined string. */
export type TranslatedValue = Record<string, ImportValue[] | string>;

/** One converted cell: a plain value or, for translated fields, a dict. */
export type ConvertedCell = ImportValue | TranslatedValue;

export type ConvertedRow = ConvertedCell[];

export interface ConvertImportDataOptions {
  has_headers?: boolean;
  skip?: number;
  [key: string]: unknown;
}

export interface ConvertedImportData {
  data: ConvertedRow[];
  /** The mapped fields without the false placeholders. */
  importFields: string[];
}

function splitFieldLanguage(field: string): [string, string | undefined] {
  const index = field.indexOf('@');
  if (index < 0) return [field, undefined];
  return [field.slice(0, index), field.slice(index + 1)];
}

/**
 * Extracts the fields list without holes and the precisely matching data
 * matrix. Columns mapped on a translated field are merged into one dict per
 * language; completely empty rows are dropped; `skip` is applied after that
 * filtering because load's offsets are post-filtering.
 *
 * The file reading and the HTML column indexes are the caller's.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:1224-1304.
 */
export function convertImportData(
  fields: readonly (string | false)[],
  rowsToImport: readonly (readonly ImportValue[])[],
  options: ConvertImportDataOptions = {},
  envLang?: string,
): ConvertedImportData {
  const importFields: string[] = [];
  const basemap = new Map<string, number>();
  const translatedFields = new Set<string>();

  for (const field of fields) {
    if (field && field.includes('@')) translatedFields.add(splitFieldLanguage(field)[0]);
  }

  for (const field of fields) {
    if (!field) continue;
    const base = splitFieldLanguage(field)[0];
    if (translatedFields.has(base) && basemap.has(base)) continue;
    if (!basemap.has(base)) basemap.set(base, importFields.length);
    importFields.push(base);
  }

  if (!importFields.length) {
    throw new ImportValidationError('You must configure at least one field to import');
  }

  const firstRow = rowsToImport[0];
  if (firstRow.length !== fields.length) {
    throw new ImportValidationError(
      formatPercent(
        'Error while importing records: all rows should be of the same size, but the title row has %(title_row_entries)d entries while the first row has %(first_row_entries)d. You may need to change the separator character.',
        { title_row_entries: fields.length, first_row_entries: firstRow.length },
      ),
    );
  }

  const rows = options.has_headers ? rowsToImport.slice(1) : rowsToImport;

  const data: ConvertedRow[] = [];
  for (const row of rows) {
    let rowHasData = false;
    const rowData: ConvertedRow = [];
    for (let indexColumn = 0; indexColumn < row.length; indexColumn += 1) {
      const value = row[indexColumn];
      const field = fields[indexColumn];
      if (!field) continue;
      if (value) rowHasData = true;

      const [base, languageOption] = splitFieldLanguage(field);
      if (!translatedFields.has(base)) {
        rowData.push(value);
        continue;
      }

      const language = languageOption ?? (envLang || 'en_US');
      const baseIndex = basemap.get(base) as number;
      if (baseIndex === rowData.length) {
        rowData.push({ [language]: [value] });
      } else {
        const translated = rowData[baseIndex] as TranslatedValue;
        const list = (translated[language] ??= []) as ImportValue[];
        list.push(value);
      }
    }
    if (rowHasData) data.push(rowData);
  }

  return { data: data.slice(options.skip ?? 0), importFields };
}
