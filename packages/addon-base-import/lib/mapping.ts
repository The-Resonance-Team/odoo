// Field mapping suggestions between the imported file's headers and the
// target model's importable fields.

import { stringDistance } from './distance';

/** Maximum word distance under which a fuzzy mapping is proposed. base_import.py:187. */
export const FUZZY_MATCH_DISTANCE = 0.2;

/** One node of the importable fields tree (`get_fields_tree`). */
export interface ImportField {
  id: string;
  name: string;
  string: string;
  required: boolean;
  fields: ImportField[];
  type: string;
  modelName: string;
  comodelName?: string;
  translate: boolean;
}

/** A proposed mapping: the path of fields to import into and its word distance. */
export interface MappingSuggestion {
  fieldPath: string[];
  /** Omitted for hierarchy mappings; -1 forces a saved mapping to be kept. */
  distance?: number;
}

/** The English field labels of a model (`ir.model.fields.get_field_string`). */
export type FieldStringLookup = (modelName: string) => Readonly<Record<string, string>>;

/**
 * Removes the fields and subfields whose type does not match the header
 * types. A field with subfields is always kept: only its subfields are
 * filtered.
 *
 * Odoo 20 source: base_import.py:356-374.
 */
export function filterFieldsByTypes(
  modelFieldsTree: readonly ImportField[],
  headerTypes: readonly string[],
): ImportField[] {
  const mostLikely: ImportField[] = [];
  for (const field of modelFieldsTree) {
    if (field.fields.length) {
      mostLikely.push({ ...field, fields: filterFieldsByTypes(field.fields, headerTypes) });
    } else if (headerTypes.includes(field.type)) {
      mostLikely.push(field);
    }
  }
  return mostLikely;
}

/** Python `str.casefold` for the common cases; full Unicode folding is a gap. */
function casefold(value: string): string {
  return value.toLowerCase().replaceAll('ß', 'ss');
}

function minOf(values: readonly number[]): number {
  return values.reduce((best, value) => (value < best ? value : best), Number.POSITIVE_INFINITY);
}

/**
 * Attempts to match one header to a field of the imported model, either
 * directly or through a '/' joined relational path.
 *
 * The heuristic is: a previously saved mapping wins, then an exact match on
 * the technical name, the label or the English label, then a fuzzy match
 * (lowest word distance) restricted to the fields whose type matches the
 * header types.
 *
 * Odoo 20 source: base_import.py:833-982.
 */
export function getMappingSuggestion(
  header: string,
  fieldsTree: readonly ImportField[],
  headerTypes: readonly string[],
  mappingFields: Readonly<Record<string, string>> = {},
  getFieldStringEn: FieldStringLookup = () => ({}),
): MappingSuggestion | null {
  if (!fieldsTree.length) return null;

  const savedField = mappingFields[header.toLowerCase()];
  if (savedField) {
    return { fieldPath: savedField.split('/'), distance: -1 };
  }

  if (!header.includes('/')) {
    let matched: ImportField | undefined;
    for (const field of fieldsTree) {
      if (casefold(header) === casefold(field.name)) {
        matched = field;
        break;
      }
      if (casefold(header) === casefold(field.string)) {
        matched = field;
        break;
      }
      const englishLabels = getFieldStringEn(field.modelName);
      if (field.name in englishLabels && casefold(header) === casefold(englishLabels[field.name])) {
        matched = field;
        break;
      }
    }
    if (matched) return { fieldPath: [matched.name], distance: 0 };

    const filteredFields = filterFieldsByTypes(fieldsTree, headerTypes);
    if (!filteredFields.length) return null;

    let minDistance = 1;
    let minDistanceField: string | false = false;
    for (const field of filteredFields) {
      const distances = [
        stringDistance(casefold(header), casefold(field.name)),
        stringDistance(casefold(header), casefold(field.string)),
      ];
      const englishLabel = getFieldStringEn(field.modelName)[field.name];
      if (englishLabel) distances.push(stringDistance(casefold(header), casefold(englishLabel)));
      const currentDistance = minOf(distances);
      if (currentDistance < minDistance) {
        minDistanceField = field.name;
        minDistance = currentDistance;
      }
    }
    if (minDistance < FUZZY_MATCH_DISTANCE && minDistanceField !== false) {
      return { fieldPath: [minDistanceField], distance: minDistance };
    }
    return null;
  }

  // Relational field path: dive into the fields tree for each sub-header.
  const fieldPath: string[] = [];
  let subfieldsTree: readonly ImportField[] = fieldsTree;
  for (const rawSubHeader of header.split('/')) {
    const match = getMappingSuggestion(
      rawSubHeader.trim(),
      subfieldsTree,
      headerTypes,
      {},
      getFieldStringEn,
    );
    if (!match) return null;
    const fieldName = match.fieldPath[0];
    const parent = subfieldsTree.find((item) => item.name === fieldName);
    if (!parent) return null;
    subfieldsTree = parent.fields;
    fieldPath.push(fieldName);
  }
  // No distance is returned for hierarchy mappings.
  return { fieldPath };
}

/**
 * Avoids mapping several columns on the same field: only the suggestion with
 * the smallest distance is kept. Hierarchy mappings are considered advanced
 * and are always kept. Mutates the array, setting losing entries to null,
 * which is how Odoo deletes them from its dict.
 *
 * Odoo 20 source: base_import.py:1046-1079.
 */
export function deduplicateMappingSuggestions(
  mappingSuggestions: (MappingSuggestion | null)[],
): (MappingSuggestion | null)[] {
  const minDistancePerField = new Map<string, { distance: number; header: number }>();
  const headersToKeep = new Set<number>();
  mappingSuggestions.forEach((suggestion, header) => {
    if (!suggestion || suggestion.fieldPath.length > 1) {
      headersToKeep.add(header);
      return;
    }
    const fieldName = suggestion.fieldPath[0];
    const fieldDistance = suggestion.distance ?? 1;
    const best = minDistancePerField.get(fieldName) ?? { distance: 1, header: -1 };
    if (fieldDistance < best.distance) {
      minDistancePerField.set(fieldName, { distance: fieldDistance, header });
    }
  });
  for (const { header } of minDistancePerField.values()) headersToKeep.add(header);
  mappingSuggestions.forEach((_suggestion, header) => {
    if (!headersToKeep.has(header)) mappingSuggestions[header] = null;
  });
  return mappingSuggestions;
}

/**
 * Computes one suggestion per header then deduplicates them. Odoo keys its
 * dict by (column index, header name) and reads saved mappings from
 * `base_import.mapping`; the rewrite takes the saved mapping dict and returns
 * one entry per column.
 *
 * Odoo 20 source: base_import.py:993-1044.
 */
export function getMappingSuggestions(
  headers: readonly string[],
  headerTypes: readonly (readonly string[])[],
  fieldsTree: readonly ImportField[],
  mappingFields: Readonly<Record<string, string>> = {},
  getFieldStringEn: FieldStringLookup = () => ({}),
): (MappingSuggestion | null)[] {
  const suggestions = headers.map((header, index) =>
    getMappingSuggestion(
      header,
      fieldsTree,
      headerTypes[index] ?? [],
      mappingFields,
      getFieldStringEn,
    ),
  );
  return deduplicateMappingSuggestions(suggestions);
}
