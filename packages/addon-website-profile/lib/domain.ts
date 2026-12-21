// Odoo-style domain tuples shared by the website_profile helpers.
// Odoo builds these with odoo.fields.Domain (controllers/main.py:160-162,211-221);
// the rewrite represents a domain as a flat prefix list.

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];
