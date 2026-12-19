// Walks the model fields to apply the per-column parsers to the right
// columns, following relation paths.

import type { ImportOptions } from './header-types';
import {
  type DataMatrix,
  type ParseValuesDeps,
  parseDateFromData,
  parseFloatFromData,
} from './parse-values';

export interface ParseModelFieldInfo {
  type: string;
  relation?: string;
  attachment?: boolean;
}

export type ParseModelFieldsLookup = (
  modelName: string,
) => Readonly<Record<string, ParseModelFieldInfo>>;

function parseRecursive(
  model: string,
  prefix: string,
  data: DataMatrix,
  importFields: readonly string[],
  options: ImportOptions,
  getModelFields: ParseModelFieldsLookup,
  deps: ParseValuesDeps,
): DataMatrix {
  for (const [fieldName, field] of Object.entries(getModelFields(model))) {
    const name = prefix + fieldName;
    const index = importFields.indexOf(name);
    if ((field.type === 'date' || field.type === 'datetime') && index >= 0) {
      parseDateFromData(data, index, name, field.type, options);
    } else if (
      field.relation &&
      importFields.some((importField) => importField.startsWith(name + '/'))
    ) {
      parseRecursive(field.relation, name + '/', data, importFields, options, getModelFields, deps);
    } else if ((field.type === 'float' || field.type === 'monetary') && index >= 0) {
      parseFloatFromData(data as string[][], index, name, options, deps);
    }
    // Binary attachment columns (URL download, image validation) are out of
    // scope: they perform IO and are recorded in docs/diff/base-import.md.
  }
  return data;
}

/**
 * Parses dates/datetimes and floats for every mapped column, recursing into
 * relational fields. The model fields are supplied by the caller
 * (`fields_get` in Odoo).
 *
 * Odoo 20 source: base_import.py:1387-1440.
 */
export function parseImportData(
  data: DataMatrix,
  importFields: readonly string[],
  options: ImportOptions,
  rootModel: string,
  getModelFields: ParseModelFieldsLookup,
  deps: ParseValuesDeps = {},
): DataMatrix {
  return parseRecursive(rootModel, '', data, importFields, options, getModelFields, deps);
}
