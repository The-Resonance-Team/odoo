// Pure port of the ir.model.fields decisions in base_sparse_field.
// Sources: odoo-old/addons/base_sparse_field/models/models.py
//   serialization_field_id :22-27 (domain)
//   write                   :29-39
//   _reflect_fields         :41-82
//   _instanciate_attrs      :84-89
// SQL, DML, the registry post_init and the many2one storage stay in the
// caller: these helpers decide what to write and what to reject.

import { SERIALIZED_FIELD_TYPE } from './serialized';

/** One leaf of an Odoo domain, as a plain tuple. */
export type DomainLeaf = readonly [field: string, operator: string, value: string | number];

/**
 * `serialization_field_id` domain (models.py:22-27): a serialization field is
 * itself serialized and belongs to the same model.
 */
export function serializationFieldDomain(modelId: number): readonly DomainLeaf[] {
  return [
    ['ttype', '=', SERIALIZED_FIELD_TYPE],
    ['model_id', '=', modelId],
  ];
}

/** An ir.model.fields row as the write guard sees it. */
export interface SparseFieldRow {
  readonly name: string;
  readonly serializationFieldId: number | null;
}

/** The subset of a write's values the sparse guard reads. */
export interface IrModelFieldsWrite {
  readonly name?: string;
  readonly serializationFieldId?: number | null;
}

export type SparseFieldWriteErrorCode = 'changing-storing-system' | 'renaming-sparse-field';

/** The UserError Odoo raises, as a typed value with its English message. */
export interface SparseFieldWriteError {
  readonly code: SparseFieldWriteErrorCode;
  readonly fieldName: string;
  readonly message: string;
}

/**
 * `write` (models.py:29-39): renaming a sparse field or changing its storing
 * system is refused; the first offending field wins. Odoo raises UserError,
 * the port returns the error so the caller can raise and translate it.
 */
export function validateSparseFieldWrite(
  fields: readonly SparseFieldRow[],
  values: IrModelFieldsWrite,
): SparseFieldWriteError | null {
  if (!('serializationFieldId' in values) && !('name' in values)) {
    return null;
  }
  for (const field of fields) {
    if (
      'serializationFieldId' in values &&
      field.serializationFieldId !== values.serializationFieldId
    ) {
      return {
        code: 'changing-storing-system',
        fieldName: field.name,
        message: `Changing the storing system for field "${field.name}" is not allowed.`,
      };
    }
    if (field.serializationFieldId && field.name !== values.name) {
      return {
        code: 'renaming-sparse-field',
        fieldName: field.name,
        message: `Renaming sparse field "${field.name}" is not allowed`,
      };
    }
  }
  return null;
}

/** A field definition of a model, as reflection walks it. */
export interface ModelFieldDefinition {
  readonly name: string;
  readonly sparse: string | null;
}

/** An existing ir.model.fields row, keyed by model and field name. */
export interface ReflectedModelField {
  readonly id: number;
  readonly serializationFieldId: number | null;
}

/** A sparse field whose serialization field has no ir.model.fields row. */
export interface SerializationFieldMissing {
  readonly model: string;
  readonly field: string;
  readonly serializationField: string;
}

/** The writes `_reflect_fields` would perform, grouped by target value. */
export interface SerializationReflectionPlan {
  readonly updates: ReadonlyMap<number | null, readonly number[]>;
  readonly missingSerializationField: SerializationFieldMissing | null;
}

/** Key of a field row in the reflection map. */
export function serializationFieldKey(model: string, name: string): string {
  return `${model}.${name}`;
}

/**
 * `_reflect_fields` (models.py:41-82): point every sparse field at the id of
 * its serialization field, and clear fields that are no longer sparse. Updates
 * are grouped by target id in first-seen order. A sparse field whose
 * serialization field is not reflected reports the UserError case instead.
 *
 * The caller must supply a reflected row for every model field; Odoo indexes
 * the query result directly and raises KeyError otherwise, the port throws.
 */
export function planSerializationFieldUpdates(
  modelNames: readonly string[],
  fieldsByModel: Readonly<Record<string, readonly ModelFieldDefinition[]>>,
  existing: ReadonlyMap<string, ReflectedModelField>,
): SerializationReflectionPlan {
  const updates = new Map<number | null, number[]>();
  for (const model of modelNames) {
    for (const field of fieldsByModel[model]) {
      const row = existing.get(serializationFieldKey(model, field.name));
      if (!row) {
        throw new Error(`No reflected ir.model.fields row for ${model}.${field.name}`);
      }
      let value: number | null = null;
      if (field.sparse) {
        const serializationRow = existing.get(serializationFieldKey(model, field.sparse));
        if (!serializationRow) {
          return {
            updates,
            missingSerializationField: {
              model,
              field: field.name,
              serializationField: field.sparse,
            },
          };
        }
        value = serializationRow.id;
      }
      if (row.serializationFieldId !== value) {
        const ids = updates.get(value);
        if (ids) {
          ids.push(row.id);
        } else {
          updates.set(value, [row.id]);
        }
      }
    }
  }
  return { updates, missingSerializationField: null };
}

/** The ir.model.fields data `_instanciate_attrs` reads. */
export interface FieldData {
  readonly serializationFieldId?: number | null;
}

/**
 * `_instanciate_attrs` (models.py:84-89): when the field has a serialization
 * field, its name becomes the field's `sparse` attribute. The caller resolves
 * the many2one to a name; null or empty attrs stay untouched, as in Odoo.
 */
export function applySerializationFieldAttrs(
  attrs: Record<string, unknown> | null,
  fieldData: FieldData,
  serializationFieldName: string | null,
): Record<string, unknown> | null {
  if (attrs === null || Object.keys(attrs).length === 0 || !fieldData.serializationFieldId) {
    return attrs;
  }
  return { ...attrs, sparse: serializationFieldName };
}
