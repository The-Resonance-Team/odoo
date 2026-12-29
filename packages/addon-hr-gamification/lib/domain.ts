// Shared pure types for the hr_gamification port.
// Source: odoo-old/addons/hr_gamification (pinned 67611077d3ee) and the Odoo
// domain representation.

/** A leaf of an Odoo domain, e.g. `['company_id', 'in', [1]]`. */
export type DomainLeaf = readonly [string, string, unknown];

/** An Odoo domain in prefix notation: operators and leaves, in source order. */
export type OdooDomain = ReadonlyArray<string | DomainLeaf>;
