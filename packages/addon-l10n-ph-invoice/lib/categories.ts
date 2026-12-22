/**
 * Product-category scope expansion.
 *
 * Port of the `child_of` search shared by
 * `_l10n_ph_get_applied_category_ids`
 * (l10n_ph_invoice/models/l10n_ph_discount_privilege.py:73-83) and
 * `_compute_scope_category_ids`
 * (l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py:88-96).
 *
 * Odoo searches `[("id", "child_of", categories.ids)]`, which returns every
 * selected category and all of its descendants. The database search is not
 * ported: the caller reads the category tree once and passes the parent map.
 */
export function expandCategoryIds(
  selectedIds: readonly number[],
  parentById: ReadonlyMap<number, number | null>,
): Set<number> {
  const childrenById = new Map<number, number[]>();
  for (const [id, parentId] of parentById) {
    if (parentId == null) continue;
    const children = childrenById.get(parentId);
    if (children) children.push(id);
    else childrenById.set(parentId, [id]);
  }

  const expanded = new Set<number>();
  const queue = [...selectedIds];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (expanded.has(id)) continue;
    expanded.add(id);
    for (const childId of childrenById.get(id) ?? []) queue.push(childId);
  }
  return expanded;
}
