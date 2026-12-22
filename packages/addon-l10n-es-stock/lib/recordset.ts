// Recordset helpers shared by the pure ports.
// Odoo recordsets are ordered sets: an id appears once, in recordset order.
// Plain arrays do not have that guarantee, so the ports normalize record
// inputs first.

/**
 * Remove duplicate ids, keeping the first occurrence, like iterating a
 * recordset (`self.ids` is unique and ordered).
 */
export function uniqueById<T extends { readonly id: bigint }>(records: readonly T[]): T[] {
  const seen = new Set<bigint>();
  const unique: T[] = [];
  for (const record of records) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    unique.push(record);
  }
  return unique;
}
