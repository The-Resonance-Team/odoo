// Domain shapes shared by the search builders.
// Source: odoo/orm/domains.py (Odoo 20) and the domains built in
// odoo-old/addons/website_event_track (pinned 67611077d3ee).
import type { EventDomain } from '@odoo/addon-event';

/** One `(field, operator, value)` condition, as in Odoo's domain lists. */
export type DomainLeaf = EventDomain[number];

/** Prefix operators of a list domain: AND, OR and NOT. */
export type DomainOperator = '&' | '|' | '!';

/** A list domain in Odoo's prefix notation. */
export type Domain = readonly (DomainLeaf | DomainOperator)[];

/**
 * `Domain.AND(domains)` (domains.py:340-342) as a list domain: the domains
 * are conjoined left to right, so three domains become `& & d1 d2 d3`.
 * Empty domains are Odoo's TRUE and are dropped.
 */
export function andDomains(...domains: readonly Domain[]): Domain {
  const nonEmpty = domains.filter((domain) => domain.length > 0);
  if (nonEmpty.length === 0) return [];
  const [first, ...rest] = nonEmpty;
  return rest.reduce<Domain>((left, right) => ['&', ...left, ...right], first);
}
