// Pure ports of the website_crm merge hooks.
// Sources:
//   crm_lead.py      _merge_get_fields_specific :41-45
//   website_visitor.py _merge_visitor           :49-56
// The merge itself, the recordset writes and the unlink are the caller's; the
// functions only build the x2many commands Odoo writes.

/** Odoo's (6, 0, ids) set command. */
export type VisitorIdsSetCommand = readonly [6, 0, readonly bigint[]];

export interface LeadMergeVisitorField {
  readonly visitor_ids: VisitorIdsSetCommand;
}

/**
 * _merge_get_fields_specific (crm_lead.py:41-45): the merge adds every visitor
 * of every merged lead to the target. `visitorIdsPerLead` is
 * `leads.visitor_ids.ids` in recordset order; a recordset holds an id once,
 * so the union keeps the first appearance. Odoo documents a mapped
 * recordset's order as arbitrary (odoo/orm/models.py:5608-5610); first
 * appearance is the port's deterministic choice.
 */
export function planVisitorIdsMergeField(
  visitorIdsPerLead: readonly (readonly bigint[])[],
): LeadMergeVisitorField {
  const ids: bigint[] = [];
  const seen = new Set<bigint>();
  for (const visitorIds of visitorIdsPerLead) {
    for (const id of visitorIds) {
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  }
  return { visitor_ids: [6, 0, ids] };
}

/** Odoo's (4, id) link command. */
export type LeadLinkCommand = readonly [4, bigint];

export interface VisitorMergeLeadLinks {
  readonly lead_ids: readonly LeadLinkCommand[];
}

/**
 * _merge_visitor (website_visitor.py:49-56): before the base merge, the source
 * visitor's leads are linked to the target visitor so they are not lost. An
 * empty `lead_ids` skips the write and returns null. `lead_ids` is a
 * recordset, so each lead appears once.
 */
export function planVisitorMergeLeadLinks(
  leadIds: readonly bigint[],
): VisitorMergeLeadLinks | null {
  if (leadIds.length === 0) {
    return null;
  }
  return { lead_ids: leadIds.map((id): LeadLinkCommand => [4, id]) };
}
