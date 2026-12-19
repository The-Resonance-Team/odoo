// Odoo domains as prefix (Polish) notation, shared by the event-booth-sale
// ports. Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee), the list
// representation and NEGATIVE_CONDITION_OPERATORS (:126-135, :282).

/** One `(field, operator, value)` condition. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo domain in prefix (Polish) notation. */
export type BoothDomain = readonly (DomainLeaf | '&' | '|' | '!')[];

/**
 * `Domain.NEGATIVE_OPERATORS` (domains.py:126-135, :282): the operators with a
 * negative semantic. A search method that cannot express them returns
 * NotImplemented, i.e. null here.
 */
export const NEGATIVE_DOMAIN_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);
