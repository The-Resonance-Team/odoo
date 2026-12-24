// Odoo domain expressions as plain data. The functions in this package
// build or extend domains; the ORM search that consumes them stays in the
// caller.

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type DomainOperator = '&' | '|' | '!';
export type DomainExpression = DomainLeaf | DomainOperator;
export type Domain = readonly DomainExpression[];
