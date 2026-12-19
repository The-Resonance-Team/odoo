/**
 * An Odoo search domain in its list form: triples plus `&`, `|` and `!`
 * operators. Shared by the portal address helpers.
 */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** Odoo's list representation of a search domain. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];
