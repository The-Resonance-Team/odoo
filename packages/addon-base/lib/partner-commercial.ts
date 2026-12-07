// Pure port of Odoo 20 commercial-entity resolution.
// Source: odoo-old/odoo/addons/base/models/res_partner.py:602-608.

export interface CommercialPartnerNode {
  readonly id: bigint;
  readonly parentId?: bigint | null;
}

// _compute_commercial_partner (res_partner.py:602-608): the field is
// recursive, so a partner without a parent is its own commercial partner and
// any other partner takes its parent's commercial partner. A root company is
// therefore its own commercial partner, and a contact under a company
// resolves to that company.
//
// The pinned source has no is_company branch. Odoo would recurse forever on a
// parent cycle; this port fails closed with an error instead.
export function computeCommercialPartner(
  partnerId: bigint,
  partners: ReadonlyMap<bigint, CommercialPartnerNode>,
): bigint {
  const seen = new Set<bigint>();
  let current = partners.get(partnerId);
  if (!current) {
    throw new Error('partner ' + partnerId + ' is not in the partner map');
  }
  for (;;) {
    if (seen.has(current.id)) {
      throw new Error('recursive Partner hierarchy: no commercial partner');
    }
    seen.add(current.id);
    if (current.parentId == null) {
      return current.id;
    }
    const parent = partners.get(current.parentId);
    if (!parent) {
      throw new Error(
        'parent ' + current.parentId + ' of partner ' + current.id + ' is not in the partner map',
      );
    }
    current = parent;
  }
}
