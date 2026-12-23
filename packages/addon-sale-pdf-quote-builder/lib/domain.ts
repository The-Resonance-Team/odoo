// Odoo domain values shared by the search plans of this addon. A domain is a
// flat list of leaves and operators, exactly as the ORM accepts it; nothing
// here evaluates a domain.

export type DomainOperator = '&' | '|' | '!';

/** A `(field, operator, value)` leaf. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

export type Domain = readonly (DomainOperator | DomainLeaf)[];
