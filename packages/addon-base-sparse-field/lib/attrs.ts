// Pure port of the sparse-field attribute decisions.
// Sources: odoo-old/addons/base_sparse_field
//   models/fields.py  _get_attrs             :39-48
//   models/models.py  _valid_field_parameter :12-13
// The ORM field objects, method binding and the monkey patch stay in the
// caller; this module only decides attribute values.

/** The extra field parameter a sparse field declares. */
export const SPARSE_PARAMETER = 'sparse';

/** Odoo field attributes, reduced to the ones a sparse field reads. */
export interface FieldAttrs {
  readonly sparse?: string | null;
  readonly copy?: boolean;
  readonly readonly?: boolean;
  readonly store?: boolean;
  readonly compute?: string;
  readonly inverse?: string;
  readonly [attribute: string]: unknown;
}

/** Marker the caller resolves to `_compute_sparse` / `_inverse_sparse`. */
export type SparseHandler = 'sparse';

/** Attributes of a sparse field after `_get_attrs`. */
export interface SparseFieldAttrs extends FieldAttrs {
  readonly store: false;
  readonly copy: boolean;
  readonly compute: SparseHandler;
  readonly inverse?: SparseHandler;
}

/**
 * `_get_attrs` (fields.py:39-48): a sparse field is not stored, is not copied
 * unless explicitly asked, is computed by `_compute_sparse`, and is inverted
 * by `_inverse_sparse` unless it is readonly. Non-sparse attributes are
 * returned unchanged.
 */
export function applySparseFieldAttrs(attrs: FieldAttrs): FieldAttrs | SparseFieldAttrs {
  if (!attrs.sparse) {
    return attrs;
  }
  return {
    ...attrs,
    store: false,
    copy: attrs.copy ?? false,
    compute: 'sparse',
    ...(attrs.readonly ? {} : { inverse: 'sparse' as const }),
  };
}

/**
 * `_valid_field_parameter` (models.py:12-13): `sparse` is valid in addition
 * to whatever the base model already accepts.
 */
export function isSparseFieldParameter(name: string): boolean {
  return name === SPARSE_PARAMETER;
}
