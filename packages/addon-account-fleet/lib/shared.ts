// Small shared helpers of the account_fleet ports. Private to the package.

/** A recordset's ids as Odoo's union returns them: duplicates collapse, first occurrence order. */
export function uniqueIds(ids: Iterable<bigint>): bigint[] {
  return [...new Set(ids)];
}

/** Python truthiness of a record id: an empty recordset (null) or 0 is False. */
export function isTruthyId(id: bigint | null | undefined): id is bigint {
  return id !== null && id !== undefined && id !== 0n;
}
