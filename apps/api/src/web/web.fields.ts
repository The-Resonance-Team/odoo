import { BadRequestException } from '@nestjs/common';

import type { OrmRecord } from './web.types';

/**
 * One Odoo field description: the metadata fields_get returns and the
 * projection checks a requested field against. Only fields the rewrite can
 * actually serve are listed; an unlisted field fails loudly, like Odoo's
 * Unknown field error, instead of silently reading undefined.
 */
export interface FieldMetadata {
  readonly type: string;
  readonly string: string;
  readonly relation?: string;
  readonly selection?: readonly (readonly [string, string])[];
  readonly required?: boolean;
  readonly readonly?: boolean;
  readonly store?: boolean;
  readonly sortable?: boolean;
  readonly searchable?: boolean;
}

export type FieldMap = Readonly<Record<string, FieldMetadata>>;

/** An Odoo list argument (fields, attributes): undefined/false means "all". */
function stringList(value: unknown, label: string): string[] | undefined {
  if (value === undefined || value === null || value === false) return undefined;
  if (!Array.isArray(value)) throw new BadRequestException(`${label} must be a list`);
  return value.filter((item): item is string => typeof item === 'string');
}

/**
 * fields_get(allfields=None, attributes=None): every listed field (or only the
 * requested ones), described by every attribute (or only the requested ones).
 */
export function fieldsGet(
  fields: FieldMap,
  namesValue?: unknown,
  attributesValue?: unknown,
): Record<string, Record<string, unknown>> {
  const names = stringList(namesValue, 'fields');
  const attributes = stringList(attributesValue, 'attributes');
  const result: Record<string, Record<string, unknown>> = {};
  for (const [name, field] of Object.entries(fields)) {
    if (names !== undefined && !names.includes(name)) continue;
    const description: Record<string, unknown> = {
      type: field.type,
      string: field.string,
      ...(field.relation === undefined ? {} : { relation: field.relation }),
      ...(field.selection === undefined ? {} : { selection: field.selection }),
      ...(field.required === undefined ? {} : { required: field.required }),
      ...(field.readonly === undefined ? {} : { readonly: field.readonly }),
      ...(field.store === undefined ? {} : { store: field.store }),
      ...(field.sortable === undefined ? {} : { sortable: field.sortable }),
      ...(field.searchable === undefined ? {} : { searchable: field.searchable }),
    };
    result[name] =
      attributes === undefined
        ? description
        : Object.fromEntries(
            Object.entries(description).filter(([attribute]) => attributes.includes(attribute)),
          );
  }
  return result;
}

/** Validates a requested field list against the model metadata, without records. */
export function validateFields(fieldsValue: unknown, fields: FieldMap, model: string): void {
  const names = stringList(fieldsValue, 'fields');
  if (names === undefined) return;
  for (const name of names) {
    if (!(name in fields)) throw new BadRequestException(`${model} has no field ${name}`);
  }
}

/**
 * The requested field names, checked against the model metadata even when
 * there is no record to project (a read of an empty recordset still
 * validates its fields, like Odoo).
 */
export function checkFields(
  fieldsValue: unknown,
  fields: FieldMap,
  model: string,
): string[] | undefined {
  const names = stringList(fieldsValue, 'fields');
  if (names === undefined) return undefined;
  for (const name of names) {
    if (!(name in fields)) throw new BadRequestException(`${model} has no field ${name}`);
  }
  return names;
}

/**
 * read/search_read field projection: the requested fields, checked against
 * the model metadata; a field the model does not expose is a 400.
 */
export function projectFields(
  record: OrmRecord,
  fieldsValue: unknown,
  fields: FieldMap,
  model: string,
): OrmRecord {
  const names = checkFields(fieldsValue, fields, model);
  if (names === undefined) return record;
  const result: OrmRecord = { id: record.id };
  for (const name of names) result[name] = record[name] ?? false;
  return result;
}
