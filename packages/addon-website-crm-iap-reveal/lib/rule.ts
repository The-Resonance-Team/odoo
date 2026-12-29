// Pure ports of crm.reveal.rule decisions.
// Source: odoo-old/addons/website_crm_iap_reveal/models/crm_reveal_rule.py
// (pinned 67611077d3ee). DB reads/writes, IAP HTTP, cron scheduling, ORM
// cache invalidation, chatter, and the UserError/ValidationError plumbing are
// not ported; docs/diff/website_crm_iap_reveal.md maps every method.

export const DEFAULT_REVEAL_BATCH_LIMIT = 25;
export const DEFAULT_REVEAL_MONTH_VALID = 6;
export const DEFAULT_ENDPOINT = 'https://iap-services.odoo.com';
export const REVEAL_ENDPOINT_PATH = '/iap/clearbit/1/reveal';
export const REVEAL_IP_PARAM = 'reveal.endpoint';
export const REVEAL_LEAD_MONTH_VALID_PARAM = 'reveal.lead_month_valid';
export const REVEAL_VIEW_WEEKS_VALID_PARAM = 'reveal.view_weeks_valid';
export const REVEAL_ALREADY_NOTIFIED_PARAM = 'reveal.already_notified';

export type LeadFor = 'companies' | 'people';
export type LeadType = 'lead' | 'opportunity';
export type ContactFilterType = 'role' | 'seniority';
export type Priority = '0' | '1' | '2' | '3';

export interface RevealRuleRecord {
  readonly id: bigint;
  readonly regexUrl: string | null | undefined;
  readonly websiteId: bigint | null;
  readonly countryCodes: readonly string[];
  /** (countryCode, stateCode|null). stateCode null means "any state in country". */
  readonly stateCodes: readonly (readonly [string, string | null])[];
}

export interface RevealRuleSource {
  readonly id: bigint;
  readonly active?: boolean;
  readonly regexUrl: string | null | undefined;
  readonly websiteId: bigint | null;
  readonly countries: readonly { readonly code: string }[];
  readonly states: readonly { readonly code: string; readonly countryCode: string }[];
  readonly sequence?: number;
}

export interface ActiveRevealRule {
  readonly id: bigint;
  readonly regex: string;
  readonly websiteId: bigint | false;
  readonly countryCodes: readonly string[];
  readonly stateCodes: readonly (readonly [string, string | null])[];
}

export interface ActiveRevealRules {
  readonly countryRules: Readonly<Record<string, readonly number[]>>;
  readonly rules: readonly ActiveRevealRule[];
}

/** Normalize the stored URL expression to the regex Odoo compiles (crm_reveal_rule.py:147-153). */
export function normalizeRevealRegex(regexUrl: string | null | undefined): string {
  if (!regexUrl) {
    return '.*';
  }
  if (regexUrl === '/') {
    return '.*/$';
  }
  return regexUrl;
}

/**
 * Validate a reveal rule URL expression like _check_regex_url
 * (crm_reveal_rule.py:83-90). Empty/false is accepted (it means "whole site").
 */
export function isRevealRegexValid(regexUrl: string | null | undefined): boolean {
  if (!regexUrl) {
    return true;
  }
  try {
    RegExp(regexUrl);
    return true;
  } catch {
    return false;
  }
}

function addToCountry(
  countryRules: Record<string, number[]>,
  country: string,
  ruleIndex: number,
): void {
  const existing = countryRules[country];
  if (existing) {
    existing.push(ruleIndex);
  } else {
    countryRules[country] = [ruleIndex];
  }
}

/**
 * Build the active-rule cache payload of _get_active_rules
 * (crm_reveal_rule.py:104-170). The caller supplies active rule records in
 * search order. State handling follows Odoo: start with (country, null) for
 * each country, then for each selected state remove the wildcard for that
 * country and add the concrete (country, state) pair.
 */
export function buildActiveRevealRules(
  rulesRecords: readonly RevealRuleSource[],
): ActiveRevealRules {
  const countryRules: Record<string, number[]> = {};
  const rules: ActiveRevealRule[] = [];

  for (const rule of rulesRecords) {
    const regex = normalizeRevealRegex(rule.regexUrl);
    const countries = rule.countries.map((c) => c.code);
    const states: Array<[string, string | null]> = rule.countries.map((c) => [c.code, null]);
    if (rule.states.length > 0) {
      for (const state of rule.states) {
        const wildcardIndex = states.findIndex((s) => s[0] === state.countryCode && s[1] === null);
        if (wildcardIndex >= 0) {
          states.splice(wildcardIndex, 1);
        }
        states.push([state.countryCode, state.code]);
      }
    }
    rules.push({
      id: rule.id,
      regex,
      websiteId: rule.websiteId ?? false,
      countryCodes: countries,
      stateCodes: states,
    });
    const ruleIndex = rules.length - 1;
    for (const country of countries) {
      addToCountry(countryRules, country, ruleIndex);
    }
  }

  return { countryRules, rules };
}

/**
 * Match reveal rules for a visit like _match_url (crm_reveal_rule.py:180-196).
 * A rule matches when the country/state applies, the website is unrestricted or
 * equal, the rule was not already excluded, and the URL matches the regex.
 */
export function matchRevealRules(input: {
  readonly activeRules: ActiveRevealRules;
  readonly websiteId: bigint | null;
  readonly url: string;
  readonly countryCode: string;
  readonly stateCode: string | null;
  readonly rulesExcluded: readonly string[];
}): readonly ActiveRevealRule[] {
  const { activeRules, websiteId, url, countryCode, stateCode, rulesExcluded } = input;
  const ruleIndexes = activeRules.countryRules[countryCode] ?? [];
  const matched: ActiveRevealRule[] = [];
  for (const ruleIndex of ruleIndexes) {
    const rule = activeRules.rules[ruleIndex];
    if (!rule) continue;
    const stateMatches =
      rule.stateCodes.some((s) => s[0] === countryCode && s[1] === stateCode) ||
      rule.stateCodes.some((s) => s[0] === countryCode && s[1] === null);
    const websiteMatches = rule.websiteId === false || rule.websiteId === websiteId;
    const notExcluded = !rulesExcluded.includes(String(rule.id));
    const urlMatches = new RegExp(rule.regex).test(url);
    if (stateMatches && websiteMatches && notExcluded && urlMatches) {
      matched.push(rule);
    }
  }
  return matched;
}

export interface RevealRulePayloadSource {
  readonly id: bigint;
  readonly leadFor: LeadFor;
  readonly countryCodes: readonly string[];
  readonly filterOnSize: boolean;
  readonly companySizeMin: number;
  readonly companySizeMax: number;
  /** Industry SIC groups (crm.iap.lead.industry.sic_group). */
  readonly industrySicGroups: readonly string[];
  readonly contactFilterType?: ContactFilterType;
  readonly preferredRoleRevealId?: string | null;
  readonly otherRoleRevealIds?: readonly string[];
  readonly seniorityRevealId?: string | null;
  readonly extraContacts?: number;
}

export interface RevealRulePayload {
  readonly rule_id: bigint;
  readonly lead_for: LeadFor;
  readonly countries: readonly string[];
  readonly filter_on_size: boolean;
  readonly company_size_min: number;
  readonly company_size_max: number;
  readonly industry_tags: readonly string[];
  readonly user_country: string | false;
  readonly contact_filter_type?: ContactFilterType;
  readonly preferred_role?: string;
  readonly other_roles?: readonly string[];
  readonly seniority?: string;
  readonly extra_contacts?: number;
}

/**
 * Build the per-rule IAP payload of _get_rules_payload
 * (crm_reveal_rule.py:274-307). `extra_contacts` is sent as `rule.extra_contacts - 1`.
 */
export function buildRevealRulePayload(
  rule: RevealRulePayloadSource,
  companyCountryCode: string | false,
): RevealRulePayload {
  const data: RevealRulePayload = {
    rule_id: rule.id,
    lead_for: rule.leadFor,
    countries: rule.countryCodes,
    filter_on_size: rule.filterOnSize,
    company_size_min: rule.companySizeMin,
    company_size_max: rule.companySizeMax,
    industry_tags: rule.industrySicGroups,
    user_country: companyCountryCode,
  };
  if (rule.leadFor === 'people') {
    return {
      ...data,
      contact_filter_type: rule.contactFilterType ?? 'role',
      preferred_role: rule.preferredRoleRevealId ?? '',
      other_roles: rule.otherRoleRevealIds ?? [],
      seniority: rule.seniorityRevealId ?? '',
      extra_contacts: (rule.extraContacts ?? 1) - 1,
    };
  }
  return data;
}

export interface RevealIapPayload {
  readonly ips: Readonly<Record<string, readonly bigint[]>>;
  readonly rules: Readonly<Record<string, RevealRulePayload>>;
}

/**
 * Build the IAP payload of _prepare_iap_payload (crm_reveal_rule.py:255-272).
 * Rule ids are deduped across all IPs while preserving first-seen order.
 */
export function prepareIapPayload(input: {
  readonly ipToRuleIds: Readonly<Record<string, readonly bigint[]>>;
  readonly rules: readonly RevealRulePayloadSource[];
  readonly companyCountryCode: string | false;
}): RevealIapPayload {
  const seen = new Set<string>();
  const uniqueIds: bigint[] = [];
  for (const ids of Object.values(input.ipToRuleIds)) {
    for (const id of ids) {
      const key = String(id);
      if (!seen.has(key)) {
        seen.add(key);
        uniqueIds.push(id);
      }
    }
  }
  const byId = new Map(input.rules.map((r) => [String(r.id), r] as const));
  const rules: Record<string, RevealRulePayload> = {};
  for (const id of uniqueIds) {
    const rule = byId.get(String(id));
    if (rule) {
      rules[String(id)] = buildRevealRulePayload(rule, input.companyCountryCode);
    }
  }
  return { ips: input.ipToRuleIds, rules };
}
