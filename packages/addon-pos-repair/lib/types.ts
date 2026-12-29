// Shared private types. The public seam is ../index.ts.

/** A record id, or null for an unset many2one. */
export type Id = number | string;
export type MaybeId = Id | null;
