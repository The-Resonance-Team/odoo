// Pure port of the res.partner loyalty card count of Odoo 20.
// Source: odoo-old/addons/loyalty/models/res_partner.py (pinned
// 67611077d3ee):16-41. The read group and the searches stay in the caller;
// this filters the cards and rolls the counts up the partner hierarchy.

export interface PartnerRef {
  readonly id: bigint;
  readonly parentId: bigint | null;
}

export interface LoyaltyCardRef {
  readonly partnerId: bigint | null;
  readonly companyId: bigint | null;
  readonly points: number;
  readonly programActive: boolean;
  readonly expirationDate: string | null;
}

/**
 * _compute_count_active_cards (res_partner.py:16-41): a card counts when its
 * company is empty or in the current companies, its partner is one of the
 * partners or their children, it has points, its program is active and it is
 * not expired. Counts are rolled up to every ancestor that is itself in the
 * computed set. `partners` must carry the hierarchy the ORM `child_of`
 * search would see: the computed records and their descendants.
 */
export function computeActiveLoyaltyCardCounts(input: {
  readonly partners: readonly PartnerRef[];
  readonly cards: readonly LoyaltyCardRef[];
  readonly companyIds: readonly bigint[];
  readonly today: string;
}): Map<bigint, number> {
  const childrenByParent = new Map<bigint, bigint[]>();
  for (const partner of input.partners) {
    if (partner.parentId === null) continue;
    const children = childrenByParent.get(partner.parentId) ?? [];
    children.push(partner.id);
    childrenByParent.set(partner.parentId, children);
  }
  const descendants = new Set<bigint>();
  const collect = (id: bigint): void => {
    descendants.add(id);
    for (const childId of childrenByParent.get(id) ?? []) {
      collect(childId);
    }
  };
  for (const partner of input.partners) {
    collect(partner.id);
  }
  const companies = new Set(input.companyIds);
  const perPartner = new Map<bigint, number>();
  for (const card of input.cards) {
    if (card.companyId !== null && !companies.has(card.companyId)) continue;
    if (card.partnerId === null || !descendants.has(card.partnerId)) continue;
    if (!(card.points > 0) || !card.programActive) continue;
    if (card.expirationDate !== null && card.expirationDate < input.today) continue;
    perPartner.set(card.partnerId, (perPartner.get(card.partnerId) ?? 0) + 1);
  }
  // Odoo first sets every computed partner to zero, then increments.
  const counts = new Map<bigint, number>(input.partners.map((partner) => [partner.id, 0]));
  const partnerIds = new Set(input.partners.map((partner) => partner.id));
  const parentById = new Map(input.partners.map((partner) => [partner.id, partner.parentId]));
  for (const [partnerId, count] of perPartner) {
    let current: bigint | null = partnerId;
    while (current !== null) {
      if (partnerIds.has(current)) {
        counts.set(current, (counts.get(current) ?? 0) + count);
      }
      current = parentById.get(current) ?? null;
    }
  }
  return counts;
}
