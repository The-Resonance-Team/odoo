// Odoo recordset id comparisons, reduced to plain id lists.

/** Python list equality of `recordset.ids`: same length, same order. */
export function sameIds(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/** Odoo recordset equality `__eq__`: same model (assumed) and the same id set. */
export function sameIdSet(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) return false;
  const ids = new Set(right);
  return left.every((id) => ids.has(id));
}
