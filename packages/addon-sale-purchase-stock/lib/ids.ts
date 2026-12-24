// Recordset union (odoo/orm/models.py __or__, :6081-6093): the union of two
// id lists keeps the first occurrence order and drops duplicates.

/** Union of id lists, preserving first occurrence order (recordset `|`). */
export function mergeIds(left: readonly bigint[], right: readonly bigint[]): bigint[] {
  return [...new Set([...left, ...right])];
}
