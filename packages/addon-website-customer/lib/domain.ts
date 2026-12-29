// Odoo-style domains as plain values. Nothing here evaluates a domain: the
// caller hands it to the ORM.
// Source: the domains built by
// odoo-old/addons/website_customer/controllers/main.py.

/** One Odoo domain leaf, `[field, operator, value]`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** One element of a domain: a leaf or a prefix operator. */
export type DomainItem = DomainLeaf | '&' | '|' | '!';

/** An Odoo domain: leaves and prefix operators, in source order. */
export type Domain = readonly DomainItem[];
