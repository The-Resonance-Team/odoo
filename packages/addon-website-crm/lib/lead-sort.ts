// Pure port of the crm.lead ordering the website_crm decisions rely on.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _sort_by_confidence_level :1923-1945
// website_crm calls it with reverse=True in the message composer decisions
// (website_visitor.py:36 and :60); the addon-crm package does not port it.

export type LeadType = 'lead' | 'opportunity';

export interface ConfidenceLead {
  readonly id: bigint;
  readonly type: LeadType;
  /** Odoo's `active` flag; an inactive lead is considered lost. */
  readonly active: boolean;
  /** `stage_id.sequence`; 0 when the lead has no stage (Odoo's False). */
  readonly stageSequence: number;
  /** `probability`, 0..100. */
  readonly probability: number;
}

/**
 * The tuple key of _sort_by_confidence_level (crm_lead.py:1938-1943),
 * compared element by element like Python:
 *   (type == 'opportunity' or active, type == 'opportunity',
 *    stage_id.sequence, probability, -id)
 * Booleans compare as 0/1. The last term is the negated origin id, so in the
 * default ascending order the higher id sorts first.
 */
export function compareLeadsByConfidence(a: ConfidenceLead, b: ConfidenceLead): number {
  const notLostA = a.type === 'opportunity' || a.active;
  const notLostB = b.type === 'opportunity' || b.active;
  if (notLostA !== notLostB) {
    return notLostA ? 1 : -1;
  }
  const opportunityA = a.type === 'opportunity';
  const opportunityB = b.type === 'opportunity';
  if (opportunityA !== opportunityB) {
    return opportunityA ? 1 : -1;
  }
  if (a.stageSequence !== b.stageSequence) {
    return a.stageSequence < b.stageSequence ? -1 : 1;
  }
  if (a.probability !== b.probability) {
    return a.probability < b.probability ? -1 : 1;
  }
  const negatedA = -a.id;
  const negatedB = -b.id;
  return negatedA < negatedB ? -1 : negatedA > negatedB ? 1 : 0;
}

/**
 * _sort_by_confidence_level (crm_lead.py:1923-1945): `sorted` is stable and
 * `reverse=True` reverses the comparisons while keeping equal elements in
 * their original order, exactly like sorting with the comparator swapped.
 * The input order is the recordset order.
 */
export function sortLeadsByConfidence<T extends ConfidenceLead>(
  leads: readonly T[],
  reverse = false,
): T[] {
  const comparator = reverse
    ? (a: T, b: T) => compareLeadsByConfidence(b, a)
    : compareLeadsByConfidence;
  return [...leads].sort(comparator);
}
