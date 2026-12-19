// Shared search-domain shape for the domains this package builds.
// Odoo references: website_sale_stock/models/res_partner.py:16-20 and
// :52-60, models/res_config_settings.py:9-14.

/** One search domain term, like Odoo's tuple domain: field, operator, value. */
export type DomainTerm = readonly [string, string, unknown];

/** A search domain: terms and the '&'/'|' operators between them. */
export type Domain = readonly (DomainTerm | '&' | '|')[];
