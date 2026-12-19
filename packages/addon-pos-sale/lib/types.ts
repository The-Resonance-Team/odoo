// Shared private types. The public seam is ../index.ts.

/**
 * A record id: numbers in tests and callers holding ids, canonical strings
 * from the database. Odoo's empty many2one is null here.
 */
export type Id = number | string;

export type MaybeId = Id | null;

/** Odoo compares many2one records; an unset value equals an unset value. */
export function sameId(left: MaybeId | undefined, right: MaybeId | undefined): boolean {
  if (left == null || right == null) return left == null && right == null;
  return left === right;
}

/** `dict.fromkeys` / recordset `mapped`: keep the first occurrence order. */
export function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}
