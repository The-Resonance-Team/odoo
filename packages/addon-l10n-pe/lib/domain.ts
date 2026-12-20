// Odoo domains as plain tuples, shared by the Peru ports.
//
// Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee). A domain is a
// list of ANDed leaves; relational ids stay numbers, while template records
// are named by their module-local xmlid. The tuple shape keeps the original
// field/operator/value order visible.

/** One `(field, operator, value)` leaf of an Odoo domain. */
export type PeDomainLeaf = readonly [field: string, operator: string, value: unknown];
