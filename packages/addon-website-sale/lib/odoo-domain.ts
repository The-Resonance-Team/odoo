// Shared shape of the Odoo domains the ports build.

/** A tuple term or the '|' / '&' operators of an Odoo domain. */
export type OdooDomainTerm = string | readonly [string, string, unknown];
