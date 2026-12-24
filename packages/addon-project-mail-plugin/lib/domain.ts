// Odoo domain values in prefix (Polish) notation, the old-style list form.
// The ORM evaluation stays in the caller.

/** An Odoo domain leaf: (field, operator, value). The field is 0 for the FALSE leaf. */
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];

/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/** The TRUE domain: `Domain([])` and `Domain.TRUE`. */
const TRUE_DOMAIN: Domain = [];
/** The FALSE domain: `Domain.FALSE`, the leaf `(0, '=', 1)`. */
const FALSE_DOMAIN: Domain = [[0, '=', 1]];

function isFalseDomain(domain: Domain): boolean {
  if (domain.length !== 1) {
    return false;
  }
  const leaf = domain[0];
  return typeof leaf !== 'string' && leaf[0] === 0 && leaf[1] === '=' && leaf[2] === 1;
}

/**
 * `Domain.OR`: the disjunction of the domains. No item is the FALSE domain,
 * one item is itself, a TRUE item makes the whole TRUE. The items are complete
 * domains, so an inner OR or AND stays one operand.
 */
export function orDomains(domains: readonly Domain[]): Domain {
  if (domains.length === 0) {
    return FALSE_DOMAIN;
  }
  if (domains.some((domain) => domain.length === 0)) {
    return TRUE_DOMAIN;
  }
  if (domains.length === 1) {
    return domains[0];
  }
  return [...Array<'|'>(domains.length - 1).fill('|'), ...domains.flat()];
}

/**
 * `Domain.AND`: the conjunction of the domains. TRUE items are dropped, a
 * FALSE item makes the whole FALSE, and one remaining item is itself.
 */
export function andDomains(domains: readonly Domain[]): Domain {
  if (domains.some(isFalseDomain)) {
    return FALSE_DOMAIN;
  }
  const parts = domains.filter((domain) => domain.length > 0);
  if (parts.length === 0) {
    return TRUE_DOMAIN;
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return [...Array<'&'>(parts.length - 1).fill('&'), ...parts.flat()];
}
