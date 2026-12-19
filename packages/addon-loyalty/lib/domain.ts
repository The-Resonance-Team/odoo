// Odoo domains as prefix (Polish) notation, shared by the loyalty ports.
// Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee): Domain.AND
// (:302-305), Domain.OR (:307-310) and the n-ary OR flattening (:598-668).
// The ORM search and domain optimization stay in the caller: these helpers
// only build the logical domain.

/** An Odoo domain leaf in its `(field, operator, value)` form. */
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/** `Domain.TRUE`: the empty domain, which matches everything. */
export const TRUE_DOMAIN: Domain = [];
/** `Domain.FALSE`: `Domain(0, '=', 1)`, the sentinel that matches nothing. */
export const FALSE_DOMAIN: Domain = [[0, '=', 1]];

/**
 * Odoo's `bool(domain)` (domains.py:362-368): only the TRUE domain is falsy,
 * the FALSE sentinel included in everything else.
 */
export function isTrueDomain(domain: Domain): boolean {
  return domain.length === 0;
}

/**
 * `Domain.OR(domains)` (domains.py:307-310, DomainOr._flatten :613-642):
 * no domain is FALSE, one domain is itself, otherwise an n-ary OR in prefix
 * notation. Odoo returns an AST that flattens nested ORs; the flat prefix form
 * here is equivalent for the leaves callers pass.
 */
export function orDomains(domains: readonly Domain[]): Domain {
  if (domains.length === 0) {
    return FALSE_DOMAIN;
  }
  if (domains.length === 1) {
    return domains[0];
  }
  return [...Array<'|'>(domains.length - 1).fill('|'), ...domains.flat()];
}

/**
 * `Domain.AND(domains)` (domains.py:302-305, DomainAnd._flatten :613-642):
 * no domain is TRUE, one domain is itself, otherwise the conjunction. A flat
 * prefix list already ANDs left to right, so concatenation is the port.
 */
export function andDomains(domains: readonly Domain[]): Domain {
  if (domains.length === 0) {
    return TRUE_DOMAIN;
  }
  if (domains.length === 1) {
    return domains[0];
  }
  return domains.flat();
}
