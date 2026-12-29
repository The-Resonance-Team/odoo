import { DEFAULT_REVEAL_MONTH_VALID, Priority } from './rule';

export interface RevealLeadValues {
  readonly [key: string]: unknown;
  readonly name?: string;
  readonly contact_name?: string;
  readonly email_from?: string;
  readonly function?: string;
  readonly priority?: string | false;
  readonly reveal_ip?: string;
  readonly reveal_rule_id: bigint;
  readonly referred: 'Website Visitor';
  readonly reveal_iap_credits: number;
}

export interface RevealResponse {
  readonly ip: string;
  readonly rule_id?: bigint | number | false | null;
  readonly clearbit_id?: string | false | null;
  readonly credit?: number;
  readonly reveal_data?: unknown;
  readonly people_data?: readonly {
    readonly full_name?: string;
    readonly email?: string;
    readonly title?: string;
  }[];
  readonly not_found?: boolean;
}

/**
 * Apply reveal-specific lead values on top of crm.iap.lead.helpers values
 * (crm_reveal_rule.py:388-420). `baseLeadVals` is the caller-supplied result of
 * `lead_vals_from_response` (crm_iap_mine). People data fills contact fields
 * from the first person. The suffix is appended to the name when present.
 */
export function buildRevealLeadVals(input: {
  readonly baseLeadVals: Readonly<Record<string, unknown>>;
  readonly result: RevealResponse;
  readonly rule: {
    readonly id: bigint;
    readonly priority: Priority | false | null;
    readonly suffix: string | null | undefined;
  };
}): RevealLeadValues {
  const { baseLeadVals, result, rule } = input;
  const vals: Record<string, unknown> = { ...baseLeadVals };
  const people = result.people_data;
  if (people && people.length > 0) {
    const first = people[0];
    vals.contact_name = first.full_name;
    vals.email_from = first.email;
    vals.function = first.title;
  }
  vals.priority = rule.priority ?? false;
  vals.reveal_ip = result.ip;
  vals.reveal_rule_id = rule.id;
  vals.referred = 'Website Visitor';
  vals.reveal_iap_credits = result.credit ?? 0;
  if (rule.suffix) {
    vals.name = `${String(vals.name ?? '')} - ${rule.suffix}`;
  }
  return vals as RevealLeadValues;
}

export type RevealLeadCreateDecision =
  | { readonly action: 'skip_no_rule' }
  | { readonly action: 'skip_no_clearbit' }
  | { readonly action: 'skip_existing'; readonly clearbitId: string }
  | { readonly action: 'create' };

/**
 * The guard decisions of _create_lead_from_response (crm_reveal_rule.py:352-386).
 * Odoo skips when rule_id is missing, clearbit_id is missing, or a lead with
 * the same reveal_id already exists.
 */
export function decideRevealLeadCreate(input: {
  readonly result: RevealResponse;
  readonly existingLeadForClearbitId: boolean;
}): RevealLeadCreateDecision {
  if (!input.result.rule_id) {
    return { action: 'skip_no_rule' };
  }
  if (!input.result.clearbit_id) {
    return { action: 'skip_no_clearbit' };
  }
  if (input.existingLeadForClearbitId) {
    return { action: 'skip_existing', clearbitId: String(input.result.clearbit_id) };
  }
  return { action: 'create' };
}

/** The cutoff date for _unlink_unrelevant_reveal_view (crm_reveal_rule.py:225-238). */
export function computeRevealLeadMonthCutoff(
  today: string,
  monthsValid: number = DEFAULT_REVEAL_MONTH_VALID,
): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - monthsValid);
  return d.toISOString().slice(0, 10);
}

export interface RevealServiceOutcome {
  readonly doneIps: readonly string[];
  readonly notFoundIps: readonly string[];
  readonly creditError: boolean;
}

/**
 * Classify IAP reveal service results for state updates
 * (crm_reveal_rule.py:309-350). IPs returned with data are "done" (view
 * unlinked on lead create path); IPs returned as not_found or missing from the
 * response are marked not_found. Credit error stops the cron and keeps
 * remaining views for retry.
 */
export function classifyRevealServiceResult(input: {
  readonly requestedIps: readonly string[];
  readonly revealData: readonly RevealResponse[];
  readonly creditError: boolean;
}): RevealServiceOutcome {
  const doneIps: string[] = [];
  const notFoundIps: string[] = [];
  const seen = new Set<string>();
  for (const res of input.revealData) {
    doneIps.push(res.ip);
    seen.add(res.ip);
    if (res.not_found) {
      notFoundIps.push(res.ip);
    }
  }
  for (const ip of input.requestedIps) {
    if (!seen.has(ip)) {
      notFoundIps.push(ip);
    }
  }
  return { doneIps, notFoundIps, creditError: input.creditError };
}
