// Odoo domains as prefix (Polish) notation, shared by the event ports.
// Source: odoo-old/odoo/orm/domains.py (pinned 67611077d3ee), Domain's list
// parsing (:193-274) and the AND of a condition with a domain. A plain list
// of domains is implicitly ANDed left to right, so `condition & Domain(domain)`
// is the condition followed by the domain. The Domain and DomainLeaf types are
// the mail package's.

import type { Domain, DomainLeaf } from '@odoo/addon-mail';

export type { Domain, DomainLeaf };

/** `Domain(condition) & Domain(domain)`, keeping the condition's Odoo order. */
export function andDomain(condition: DomainLeaf, domain: Domain): Domain {
  return [condition, ...domain];
}
