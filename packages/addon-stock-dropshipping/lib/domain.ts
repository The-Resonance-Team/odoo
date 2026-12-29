// Odoo domains in list syntax, shared by the ported stock domain builders.
// Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee): a list of leaves
// is implicitly ANDed left to right, '|' ORs the next two terms and '&' ANDs
// them, and nested lists are subdomains. Compiling and searching are the
// caller's; these helpers only build the domain values.

export type DomainLeaf = readonly [string, string, unknown];
export type Domain = readonly (string | DomainLeaf | Domain)[];

/** `Domain.AND([...])` in list syntax: concatenation is an implicit AND. */
export function andDomain(...domains: readonly Domain[]): Domain {
  return domains.flatMap((domain) => [...domain]);
}

/** `Domain.OR([left, right])`: the '|' operator followed by both terms. */
export function orDomain(left: Domain, right: Domain): Domain {
  return ['|', ...left, ...right];
}

/** `[('id', '!=', id)]`, the route exclusion of the replenish mixin. */
export function excludeIdDomain(id: bigint): Domain {
  return [['id', '!=', id]];
}
