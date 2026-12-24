// Pure port of the sparse field compute and inverse.
// Sources: odoo-old/addons/base_sparse_field/models/fields.py
//   _compute_sparse :51-57
//   _inverse_sparse :60-71
// Recordsets, convert_to_read and the ORM write stay in the caller: these
// helpers work on plain mappings.

/** Options for `computeSparseValue`. */
export interface SparseComputeOptions<T> {
  /**
   * `record[name].exists()` for relational fields: the caller filters the
   * value and returns the surviving one. Applied to every value, like Odoo.
   */
  readonly exists?: (value: T | undefined) => T | undefined;
}

/**
 * `_compute_sparse` (fields.py:51-57): read the sparse field from the
 * serialized mapping, then apply `exists` for relational fields.
 */
export function computeSparseValue<T>(
  values: Readonly<Record<string, T>>,
  name: string,
  options: SparseComputeOptions<T> = {},
): T | undefined {
  const value = values[name];
  return options.exists ? options.exists(value) : value;
}

/** Result of `inverseSparseValue`: the mapping to write and whether to write it. */
export interface SparseInverse<T> {
  readonly values: Record<string, T>;
  readonly changed: boolean;
}

/**
 * `_inverse_sparse` (fields.py:60-71): a truthy value is stored in the
 * serialized mapping when it differs, a falsy value is removed when present.
 * Odoo mutates the mapping in place and assigns it back only on change; the
 * port returns a new mapping and the same change decision.
 */
export function inverseSparseValue<T>(
  values: Readonly<Record<string, T>>,
  name: string,
  value: T | null | undefined,
): SparseInverse<T> {
  if (value) {
    if (values[name] === value) {
      return { values: { ...values }, changed: false };
    }
    return { values: { ...values, [name]: value }, changed: true };
  }
  if (!(name in values)) {
    return { values: { ...values }, changed: false };
  }
  const next = { ...values };
  delete next[name];
  return { values: next, changed: true };
}
