// Pure ports of the event_crm extensions of crm.lead merging.
// Source: odoo-old/addons/event_crm/models/crm_lead.py (pinned
// 67611077d3ee): _compute_registration_count (:21-24), _merge_dependences
// (:26-32) and _merge_get_fields (:34-35).
// The write of the many2many commands stays in the caller.

/**
 * `_compute_registration_count` (crm_lead.py:21-24): the number of source
 * registrations.
 */
export function computeRegistrationCount(registrationIds: readonly bigint[]): number {
  return registrationIds.length;
}

/**
 * `_merge_get_fields` (crm_lead.py:34-35): the parent merge fields plus the
 * registration rule and source event.
 */
export function getLeadMergeFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'event_lead_rule_id', 'event_id'];
}

/**
 * The dependency part of `_merge_dependences` (crm_lead.py:26-32): every
 * registration of the merged opportunities is linked on the master lead. A
 * many2many `(4, id)` link keeps one copy per id, so duplicates collapse to
 * their first occurrence.
 */
export function computeMergedRegistrationIds(
  opportunities: readonly { readonly registrationIds: readonly bigint[] }[],
): bigint[] {
  const merged: bigint[] = [];
  const seen = new Set<bigint>();
  for (const opportunity of opportunities) {
    for (const registrationId of opportunity.registrationIds) {
      if (!seen.has(registrationId)) {
        seen.add(registrationId);
        merged.push(registrationId);
      }
    }
  }
  return merged;
}
