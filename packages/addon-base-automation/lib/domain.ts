// Domain values shared by the base_automation ports.
// Odoo domains are lists of leaves, with '&' | '|' | '!' operators for
// non-conjunctive domains; a flat list is an implicit conjunction.
// Source: odoo-old/addons/base_automation/models/base_automation.py
//   filter_domain / filter_pre_domain are Char fields evaluated by safe_eval
//   :245-254
//   _get_actions search domain :673-683
//   ir_actions_server._get_children_domain :40-43
// The field of a leaf is a name, but _compute_filter_pre_domain can build a
// leaf with False when no trigger field was found :386-392, so it is typed.

export type DomainLeaf = readonly [field: string | false, operator: string, value: unknown];

/** A domain in Odoo's flat (implicit AND) form, enough for these ports. */
export type Domain = readonly DomainLeaf[];

/** Append a leaf to a flat conjunction: Domain(domain) & Domain(leaf). */
export function andDomainLeaf(domain: Domain, leaf: DomainLeaf): Domain {
  return [...domain, leaf];
}
