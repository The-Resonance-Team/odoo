// Pure definition data of the `sparse_fields.test` transient model.
// Source: odoo-old/addons/base_sparse_field/models/models.py:92-102.
// The model registration, its transient table and the res.partner many2one
// stay in the caller; the field list and selection map are plain values.

export const SPARSE_TEST_MODEL = 'sparse_fields.test';
export const SPARSE_TEST_DESCRIPTION = 'Sparse fields Test';

/** `selection=[('one', 'One'), ('two', 'Two')]` (models.py:101). */
export const SPARSE_TEST_SELECTION = {
  one: 'One',
  two: 'Two',
} as const;

export type SparseTestSelection = keyof typeof SPARSE_TEST_SELECTION;

export type SparseTestFieldType =
  | 'serialized'
  | 'boolean'
  | 'integer'
  | 'float'
  | 'char'
  | 'selection'
  | 'many2one';

/** One field of the test model: type plus the sparse storage it points at. */
export interface SparseTestField {
  readonly name: string;
  readonly type: SparseTestFieldType;
  readonly sparse: string | null;
  readonly selection?: Readonly<Record<string, string>>;
  readonly relation?: string;
}

/** The fields of `sparse_fields.test` in declaration order (models.py:96-102). */
export const SPARSE_TEST_FIELDS: readonly SparseTestField[] = [
  { name: 'data', type: 'serialized', sparse: null },
  { name: 'boolean', type: 'boolean', sparse: 'data' },
  { name: 'integer', type: 'integer', sparse: 'data' },
  { name: 'float', type: 'float', sparse: 'data' },
  { name: 'char', type: 'char', sparse: 'data' },
  { name: 'selection', type: 'selection', sparse: 'data', selection: SPARSE_TEST_SELECTION },
  { name: 'partner', type: 'many2one', sparse: 'data', relation: 'res.partner' },
];
