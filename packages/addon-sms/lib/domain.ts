// Shared Odoo domain shapes for the pure ports that build search domains.

/** An Odoo domain leaf. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];
