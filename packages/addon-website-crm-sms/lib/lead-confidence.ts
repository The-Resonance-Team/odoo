// Pure port of the crm.lead confidence ordering used by website_crm_sms.
// Source: odoo-old/addons/crm/models/crm_lead.py (pinned 67611077d3ee)
//   _sort_by_confidence_level :1923-1945 (key :1938-1943)
// website_crm_sms filters the visitor's leads by phone and calls it with
// reverse=True in _check_for_sms_composer (:13) and
// _prepare_sms_composer_context (:20). @odoo/addon-crm does not export it, so
// the heuristic is ported here.

/** `crm.lead.type` selection values. */
export type CrmLeadType = 'lead' | 'opportunity';

/**
 * The `crm.lead` values the confidence key reads. Odoo sorts the recordset,
 * so the id is `_origin.id`: the id of the stored record, which is `id` for a
 * persisted lead.
 */
export interface SmsComposerLead {
  readonly id: number;
  /** `crm.lead.phone`; Odoo Char values are a string or false when empty. */
  readonly phone: string | false;
  /** `crm.lead.type`. */
  readonly type: CrmLeadType;
  /** `crm.lead.active`. */
  readonly active: boolean;
  /** `crm.lead.stage_id.sequence`; false when the many2one is empty. */
  readonly stageSequence: number | false;
  /** `crm.lead.probability`. */
  readonly probability: number;
}

/** Odoo compares an empty integer field as Python's False, which is 0. */
function sequenceValue(sequence: number | false): number {
  return sequence === false ? 0 : sequence;
}

/**
 * The ascending tuple key of `opps_key` (:1938-1943), element by element:
 * "not lost" (an opportunity or an active lead), then opportunity, stage
 * sequence, probability and finally `-id`.
 */
function compareLeadConfidence(a: SmsComposerLead, b: SmsComposerLead): number {
  const aNotLost = a.type === 'opportunity' || a.active;
  const bNotLost = b.type === 'opportunity' || b.active;
  if (aNotLost !== bNotLost) {
    return aNotLost ? 1 : -1;
  }

  const aOpportunity = a.type === 'opportunity';
  const bOpportunity = b.type === 'opportunity';
  if (aOpportunity !== bOpportunity) {
    return aOpportunity ? 1 : -1;
  }

  const aSequence = sequenceValue(a.stageSequence);
  const bSequence = sequenceValue(b.stageSequence);
  if (aSequence !== bSequence) {
    return aSequence < bSequence ? -1 : 1;
  }

  if (a.probability !== b.probability) {
    return a.probability < b.probability ? -1 : 1;
  }

  if (a.id !== b.id) {
    return a.id > b.id ? -1 : 1;
  }

  return 0;
}

/**
 * `lead_ids.filtered(lambda l: l.phone == self.mobile)` followed by
 * `_sort_by_confidence_level(reverse=True)`, returning the first lead or
 * undefined when the selection is empty. The phone match is Python equality
 * on the field values, so an empty phone matches an empty mobile. The
 * descending comparator keeps Python's reverse-sort stability for equal
 * keys.
 */
export function selectSmsComposerLead(
  leads: readonly SmsComposerLead[],
  mobile: string | false,
): SmsComposerLead | undefined {
  return leads
    .filter((lead) => lead.phone === mobile)
    .sort((a, b) => compareLeadConfidence(b, a))[0];
}
