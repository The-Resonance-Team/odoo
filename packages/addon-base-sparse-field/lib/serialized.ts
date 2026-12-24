// Pure port of the Serialized field conversions.
// Sources: odoo-old/addons/base_sparse_field/models/fields.py
//   Serialized metadata      :78-83
//   convert_to_column_insert :85-86
//   convert_to_cache         :88-90
//   convert_to_record        :92-93
// The field registration (`fields.Serialized = Serialized`) and ORM column
// storage stay in the caller. Odoo's json_default for non-JSON values is not
// ported: callers pass JSON-serializable sparse values.

/** A value the serialized field accepts: a mapping, cached text or nothing. */
export type SerializedValue = Readonly<Record<string, unknown>> | string | null | undefined;

/** `Serialized.type` (fields.py:80): the selection value of the field. */
export const SERIALIZED_FIELD_TYPE = 'serialized';

/** `Serialized.column_type` (fields.py:81): a PostgreSQL text column. */
export const SERIALIZED_COLUMN_TYPE = ['text', 'text'] as const;

/** `Serialized.prefetch` (fields.py:83): not prefetched by default. */
export const SERIALIZED_PREFETCH = false;

function isMapping(value: SerializedValue): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}

/**
 * `convert_to_cache` (fields.py:88-90): a mapping is JSON encoded, anything
 * else is kept if truthy and becomes null otherwise.
 */
export function serializedToCache(value: SerializedValue): string | null {
  if (isMapping(value)) {
    return JSON.stringify(value);
  }
  return value || null;
}

/**
 * `convert_to_column_insert` (fields.py:85-86): a column insert writes the
 * cache format.
 */
export function serializedToColumn(value: SerializedValue): string | null {
  return serializedToCache(value);
}

/**
 * `convert_to_record` (fields.py:92-93): cached text decodes to a mapping;
 * nothing decodes to an empty mapping.
 */
export function serializedToRecord(value: string | null | undefined): Record<string, unknown> {
  return JSON.parse(value || '{}') as Record<string, unknown>;
}
