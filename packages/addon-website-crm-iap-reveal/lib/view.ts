// Pure ports of crm.reveal.view decisions.
// Source: odoo-old/addons/website_crm_iap_reveal/models/crm_reveal_view.py

export const DEFAULT_REVEAL_VIEW_WEEKS_VALID = 5;

export type RevealViewState = 'to_process' | 'not_found';

export interface RevealViewRecord {
  readonly revealIp: string;
  readonly revealRuleId: bigint;
  readonly revealState: RevealViewState;
  readonly createDate: string;
}

/**
 * The cleanup cutoff date of _clean_reveal_views (crm_reveal_view.py:26-33):
 * not-found views with create_date before today minus `weeksValid` weeks are
 * removed. The date is returned as YYYY-MM-DD (UTC date arithmetic).
 */
export function computeRevealViewCleanupCutoff(
  today: string,
  weeksValid: number = DEFAULT_REVEAL_VIEW_WEEKS_VALID,
): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - weeksValid * 7);
  return d.toISOString().slice(0, 10);
}

export interface RevealViewCreatePlan {
  readonly revealIp: string;
  readonly ruleIds: readonly bigint[];
  readonly rulesExcluded: readonly string[];
}

/**
 * The decision of _create_reveal_view (crm_reveal_view.py:35-51): matching
 * rules produce one to_process view row per rule (ON CONFLICT DO NOTHING in
 * SQL) and the matched rule ids are appended to the excluded cookie list. When
 * no rule matches, nothing is created and the caller keeps the cookie as-is.
 */
export function planRevealViewCreate(input: {
  readonly ipAddress: string;
  readonly matchedRuleIds: readonly bigint[];
  readonly rulesExcluded: readonly string[];
}): RevealViewCreatePlan | null {
  if (input.matchedRuleIds.length === 0) {
    return null;
  }
  return {
    revealIp: input.ipAddress,
    ruleIds: input.matchedRuleIds,
    rulesExcluded: [...input.rulesExcluded, ...input.matchedRuleIds.map(String)],
  };
}
