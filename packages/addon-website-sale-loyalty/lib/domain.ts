/**
 * Odoo domains as plain data: the polish-notation lists accepted by every
 * Odoo search, kept here so the ported decisions can return them without an
 * ORM. A leaf is `[field, operator, value]`; the operators combine the
 * expressions that precede them.
 */

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type DomainOperator = '&' | '|' | '!';
export type DomainTerm = DomainLeaf | DomainOperator;
export type Domain = readonly DomainTerm[];

/**
 * The operands of a domain whose top-level expression is a conjunction.
 *
 * A serialized domain `['&', A, B, C]` parses as `((A AND B) AND C)`, so its
 * top-level operator is `&` and dropping that operator leaves the operands in
 * the same order. Any other domain is a single expression and is its own
 * operand.
 */
function conjunctionOperands(domain: Domain): readonly DomainTerm[] {
  return domain[0] === '&' ? domain.slice(1) : domain;
}

/**
 * Conjunction of domains, flattening nested conjunctions like
 * `Domain.AND` does.
 *
 * Odoo: `odoo/orm/domains.py` `Domain.AND` (246-250) and `DomainAnd.apply`,
 * which drops the true domain and flattens conjunction operands.
 */
export function andDomains(...domains: readonly Domain[]): Domain {
  const nonEmpty = domains.filter((domain) => domain.length > 0);
  if (nonEmpty.length === 0) {
    return [];
  }
  if (nonEmpty.length === 1) {
    return nonEmpty[0];
  }
  return ['&', ...nonEmpty.flatMap(conjunctionOperands)];
}
