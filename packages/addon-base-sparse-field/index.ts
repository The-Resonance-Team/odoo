/**
 * Public base_sparse_field entry point: pure sparse-field decisions.
 * Implementation is private under lib/ (packages/README.md). ORM field
 * objects, recordsets, ir.model.fields storage and SQL reflection stay with
 * the caller; docs/diff/base_sparse_field.md maps every Odoo method.
 */

export type { FieldAttrs, SparseFieldAttrs, SparseHandler } from './lib/attrs';
export { SPARSE_PARAMETER, applySparseFieldAttrs, isSparseFieldParameter } from './lib/attrs';

export type { SparseComputeOptions, SparseInverse } from './lib/value';
export { computeSparseValue, inverseSparseValue } from './lib/value';

export type { SerializedValue } from './lib/serialized';
export {
  SERIALIZED_COLUMN_TYPE,
  SERIALIZED_FIELD_TYPE,
  SERIALIZED_PREFETCH,
  serializedToCache,
  serializedToColumn,
  serializedToRecord,
} from './lib/serialized';

export type {
  DomainLeaf,
  FieldData,
  IrModelFieldsWrite,
  ModelFieldDefinition,
  ReflectedModelField,
  SerializationFieldMissing,
  SerializationReflectionPlan,
  SparseFieldRow,
  SparseFieldWriteError,
  SparseFieldWriteErrorCode,
} from './lib/ir-model-fields';
export {
  applySerializationFieldAttrs,
  planSerializationFieldUpdates,
  serializationFieldDomain,
  serializationFieldKey,
  validateSparseFieldWrite,
} from './lib/ir-model-fields';

export type { SparseTestField, SparseTestFieldType, SparseTestSelection } from './lib/test-model';
export {
  SPARSE_TEST_DESCRIPTION,
  SPARSE_TEST_FIELDS,
  SPARSE_TEST_MODEL,
  SPARSE_TEST_SELECTION,
} from './lib/test-model';
