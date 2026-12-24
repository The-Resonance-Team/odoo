// The value a related one2many reads, as Odoo 20 resolves it.
// Source: odoo-old/odoo/orm/fields.py:745-762 (pinned 67611077d3ee):
//   values = list(records)
//   for name in self.related.split('.')[:-1]:
//       values = [value[name][:1] for value in values]
//   ...
//   record[self.name] = self._process_related(value[self.related_field.name], ...)
// Every intermediate relational value is sliced to its first record, so the
// last field is read from the first record only. For
// `project.task.user_skill_ids` (related `user_ids.employee_skill_ids`) that is
// the first assignee in `res.users` order (`_order = 'name, login'`,
// odoo/addons/base/models/res_users.py:177).

/**
 * Read the target ids of a related one2many whose intermediate values are
 * recordsets, given each intermediate record's target ids in recordset order.
 *
 * Odoo keeps only the first record (`value[name][:1]`), and a one2many read
 * returns distinct records, so the result is the first entry deduplicated in
 * first-seen order. A missing or empty first entry reads as no ids.
 */
export function readRelatedOneToManyIds(
  relatedIdsByRecord: readonly (readonly bigint[])[],
): bigint[] {
  const first = relatedIdsByRecord[0];
  return first ? [...new Set(first)] : [];
}
