// Small shared helpers of the project_timesheet_holidays ports. Private to
// the package.

/**
 * Odoo recordset union (`|`): duplicates collapse by id, first occurrence
 * order.
 */
export function unionById<T extends { readonly id: bigint }>(
  left: readonly T[],
  right: readonly T[],
): readonly T[] {
  const seen = new Set<bigint>();
  const result: T[] = [];
  for (const record of [...left, ...right]) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    result.push(record);
  }
  return result;
}
