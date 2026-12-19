// Pure port of the crm.lead show_enrich_button compute.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :19-25.

export interface ShowEnrichButtonInput {
  readonly active: boolean;
  readonly emailFrom: string | null;
  /** The stored email_quality selection; 'incorrect' hides the button. */
  readonly emailState: string | null;
  readonly iapEnrichDone: boolean;
  readonly revealId: string | null;
  readonly probability: number | null;
}

/**
 * `_compute_show_enrich_button` (crm_lead.py:19-25): the manual enrich button
 * shows only on an active lead with an email that is not known-incorrect, not
 * already enriched, without a reveal id and not won. Every field is tested for
 * Python truthiness, and the won test is exact equality with 100.
 */
export function computeShowEnrichButton(input: ShowEnrichButtonInput): boolean {
  if (
    !input.active ||
    !input.emailFrom ||
    input.emailState === 'incorrect' ||
    input.iapEnrichDone ||
    input.revealId ||
    input.probability === 100
  ) {
    return false;
  }
  return true;
}
