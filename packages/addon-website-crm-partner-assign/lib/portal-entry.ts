// Pure port of the portal.entry visibility override.
// Source: odoo-old/addons/website_crm_partner_assign/models/portal_entry.py:7-15

export interface PortalCardVisibilityInput {
  /** The portal entries being filtered (`self.ids`). */
  readonly entryIds: readonly bigint[];
  /** The parent `_filter_visible_portal_cards` result. */
  readonly visibleEntryIds: readonly bigint[];
  /** `env.ref('...portal_entry_opportunities', False)` id. */
  readonly opportunityEntryId: bigint | null;
  readonly partnerGradeId: bigint | null;
  readonly commercialPartnerGradeId: bigint | null;
}

/**
 * `_filter_visible_portal_cards` (portal_entry.py:7-15): the opportunities
 * card is added for a graded partner (or commercial partner) and removed
 * otherwise. Odoo's recordset union orders by id; the port keeps the given
 * order and appends the card.
 */
export function filterVisiblePortalCards(input: PortalCardVisibilityInput): bigint[] {
  const visible = [...input.visibleEntryIds];
  const opportunity = input.opportunityEntryId;
  if (opportunity === null || !input.entryIds.includes(opportunity)) {
    return visible;
  }
  if (input.partnerGradeId || input.commercialPartnerGradeId) {
    if (!visible.includes(opportunity)) {
      visible.push(opportunity);
    }
  } else {
    const index = visible.indexOf(opportunity);
    if (index !== -1) {
      visible.splice(index, 1);
    }
  }
  return visible;
}
