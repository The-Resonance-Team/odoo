// Odoo domain terms as plain data: [field, operator, value] tuples mixed with
// the '|', '&' and '!' prefix operators (odoo/osv/expression.py Domain).

export type EcDomainTerm = readonly [field: string, operator: string, value: unknown];

export type EcDomain = readonly (EcDomainTerm | '|' | '&' | '!')[];
