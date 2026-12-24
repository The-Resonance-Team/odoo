// Odoo search domains as prefix (Polish) notation, shared by the ports.
// Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee). A plain list of
// domain elements is implicitly ANDed left to right.

export type OdooDomainLeaf = readonly [string, string, unknown];

export type OdooDomain = readonly OdooDomainLeaf[];
