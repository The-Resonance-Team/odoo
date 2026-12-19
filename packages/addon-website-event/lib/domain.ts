// Odoo domains as prefix (Polish) notation, shared by the website event
// ports. Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee), the
// legacy list syntax and the boolean algebra where TRUE is the empty domain.

export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];

export type DomainItem = DomainLeaf | '&' | '|' | '!';

export type Domain = readonly DomainItem[];

/** Odoo's Domain.TRUE. */
export const TRUE_DOMAIN: Domain = [];

/** Domain AND: TRUE is neutral. */
export function andDomain(left: Domain, right: Domain): Domain {
  if (left.length === 0) return right;
  if (right.length === 0) return left;
  return ['&', ...left, ...right];
}

/** Domain OR: Odoo's TRUE | X is TRUE. */
export function orDomain(left: Domain, right: Domain): Domain {
  if (left.length === 0 || right.length === 0) return TRUE_DOMAIN;
  return ['|', ...left, ...right];
}
