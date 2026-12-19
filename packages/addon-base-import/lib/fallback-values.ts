// Replaces unparsable boolean/selection values with the fallback chosen by
// the user after a first failed import.

import type { ConvertedRow } from './convert-data';

export interface FallbackValueOption {
  fallback_value: string;
  field_model: string;
  field_type: string;
  /** Filled from the selection labels for selection fields. */
  selection_values?: string[];
}

export type FallbackValues = Record<string, FallbackValueOption>;

/** A selection entry: [technical value, label]. */
export type SelectionEntry = readonly [string, string];

/**
 * For boolean and selection fields, replaces a value that does not match the
 * accepted values with the configured fallback value ('skip' clears it). The
 * selection labels are fetched by the caller (`fields_get` in Odoo).
 *
 * Odoo 20 source: base_import.py:1758-1825.
 */
export function handleFallbackValues(
  importFields: readonly string[],
  inputFileData: ConvertedRow[],
  fallbackValues: FallbackValues,
  getSelection: (model: string, field: string) => readonly SelectionEntry[],
): ConvertedRow[] {
  for (const fieldString of Object.keys(fallbackValues)) {
    const fallback = fallbackValues[fieldString];
    if (fallback.field_type !== 'selection') continue;
    const fieldPath = fieldString.split('/');
    const targetField = fieldPath[fieldPath.length - 1];
    fallback.selection_values = getSelection(fallback.field_model, targetField).map(([, label]) =>
      label.toLowerCase(),
    );
  }

  for (const records of inputFileData) {
    for (let columnIndex = 0; columnIndex < records.length; columnIndex += 1) {
      const field = importFields[columnIndex];
      const fallback = field ? fallbackValues[field] : undefined;
      if (!fallback) continue;
      let value = records[columnIndex];
      if (fallback.field_type === 'boolean') {
        const text = String(value).toLowerCase();
        if (!['0', '1', 'true', 'false'].includes(text)) value = fallback.fallback_value;
      } else if (
        fallback.field_type === 'selection' &&
        !(fallback.selection_values ?? []).includes(String(value).toLowerCase())
      ) {
        value = fallback.fallback_value !== 'skip' ? fallback.fallback_value : null;
      }
      records[columnIndex] = value;
    }
  }
  return inputFileData;
}
