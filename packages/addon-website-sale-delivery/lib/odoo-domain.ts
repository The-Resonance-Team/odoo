/** One Odoo search domain term: a `[field, operator, value]` triple or a logical operator. */
export type OdooDomainTerm = readonly [string, string, unknown] | '&' | '|' | '!';
