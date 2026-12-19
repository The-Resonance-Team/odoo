// Merges several columns mapped on the same field into one value.

import type { ConvertedCell, ConvertedRow, TranslatedValue } from './convert-data';
import type { ImportOptions } from './header-types';
import { stringifyDateLikeObjects } from './parse-values';

/** How multiple mapped columns are joined, per target field type. base_import.py:53-58. */
export const CONCAT_SEPARATOR_IMPORT: Readonly<Record<string, string>> = {
  char: ' ',
  text: '\n',
  html: '<br>',
  many2many: ',',
};

export interface ModelFieldInfo {
  type: string;
  translate?: boolean;
  trim?: boolean;
  relation?: string;
}

/** The fields of a model, as `fields_get` would describe them. */
export type ModelFieldsLookup = (modelName: string) => Readonly<Record<string, ModelFieldInfo>>;

export interface MultiMappingOptions {
  /** The `import_options` context used to stringify date-like values. */
  importOptions?: ImportOptions;
  /** The environment language, for translation unwrapping. */
  envLang?: string;
}

export interface MultiMappingResult {
  importFields: string[];
  mergedData: ConvertedCell[][];
}

function isTranslatedValue(value: ConvertedCell): value is TranslatedValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !('year' in value);
}

/**
 * Concatenates the columns mapped on the same field: char with spaces, text
 * with newlines, html with <br>, many2many with commas. Translated values are
 * merged per language and unwrapped when only the environment language is
 * present. Columns mapped on a relation path merge at the deepest field.
 *
 * Odoo 20 source: base_import.py:1664-1756.
 */
export function handleMultiMapping(
  importFields: readonly string[],
  inputFileData: readonly ConvertedRow[],
  rootModel: string,
  getModelFields: ModelFieldsLookup,
  options: MultiMappingOptions = {},
): MultiMappingResult {
  const mappedFieldIndexes = new Map<string, number[]>();
  let filteredIndex = 0;
  for (const field of importFields) {
    if (!field) continue;
    const indexes = mappedFieldIndexes.get(field);
    if (indexes) indexes.push(filteredIndex);
    else mappedFieldIndexes.set(field, [filteredIndex]);
    filteredIndex += 1;
  }
  const resultFields = [...mappedFieldIndexes.keys()];
  const importOptions = options.importOptions ?? {};
  const envLang = options.envLang || 'en_US';

  const mergedData: ConvertedCell[][] = [];
  for (const record of inputFileData) {
    const newRecord: ConvertedCell[] = [];
    for (const [fields, indexes] of mappedFieldIndexes) {
      const splitFields = fields.split('/');
      const targetField = splitFields[splitFields.length - 1];
      let targetModel = rootModel;
      for (const fieldName of splitFields) {
        if (fieldName === targetField) continue;
        const fieldsOfModel = getModelFields(targetModel);
        if (fieldName in fieldsOfModel) {
          const relation = fieldsOfModel[fieldName].relation;
          if (!relation) throw new TypeError(`'${fieldName}' has no attribute '_name'`);
          targetModel = relation;
        }
      }
      const fieldInfo = getModelFields(targetModel)[targetField.split('.')[0]];
      const fieldType = fieldInfo ? fieldInfo.type : '';

      if (fieldType in CONCAT_SEPARATOR_IMPORT) {
        const separator = CONCAT_SEPARATOR_IMPORT[fieldType];
        if (fieldType !== 'many2many') {
          const trim = fieldType === 'char' && Boolean(fieldInfo?.trim);
          const first = record[indexes[0]];
          if (fieldInfo?.translate && isTranslatedValue(first)) {
            let translations: Record<string, string> = Object.fromEntries(
              Object.entries(first).map(([language, values]) => [
                language,
                Array.isArray(values) ? values.join(separator) : String(values),
              ]),
            );
            const languages = Object.keys(translations);
            if (languages.length === 1 && languages[0] === envLang) {
              newRecord.push(translations[languages[0]]);
            } else {
              newRecord.push(translations);
            }
          } else {
            newRecord.push(
              indexes
                .filter((index) => record[index])
                .map((index) =>
                  String(stringifyDateLikeObjects(record[index], importOptions, trim)),
                )
                .join(separator),
            );
          }
        } else {
          newRecord.push(
            indexes
              .filter((index) => record[index])
              .map((index) => String(record[index]))
              .join(separator),
          );
        }
      } else if (fieldType === 'properties') {
        newRecord.push(
          stringifyDateLikeObjects(record[indexes[0]], importOptions) as ConvertedCell,
        );
      } else {
        newRecord.push(record[indexes[0]]);
      }
    }
    mergedData.push(newRecord);
  }
  return { importFields: resultFields, mergedData };
}
