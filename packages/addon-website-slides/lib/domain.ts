// Shared domain shape for the pure ports of Odoo 20 website_slides.
// An Odoo domain is a flat list of leaves and logical operators; a nested
// list is an implicit AND. Searches and their SQL stay out of scope, but the
// domains Odoo builds are pure values and worth porting.

/** A leaf Odoo domain term, e.g. `['visibility', 'in', ['public']]`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain: leaves, `'&'`/`'|'`/`'!'` operators, and nested ANDed lists. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!' | Domain)[];
