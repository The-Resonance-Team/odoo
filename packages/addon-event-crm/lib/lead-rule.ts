// Pure ports of Odoo 20 event.lead.rule behavior.
// Source: odoo-old/addons/event_crm/models/event_lead_rule.py (pinned
// 67611077d3ee):
//   field defaults                 :72, :77-89, :103-106
//   _onchange_lead_sales_team_id   :113-116
//   _run_on_registrations, first two steps :150-170
//   _filter_registrations          :202-229
// ORM searches, literal_eval, domain evaluation and the lead writes stay in
// the caller.

import type { Domain } from '@odoo/addon-mail';

import { sortedById } from './records';
import type { LeadType } from './types';

export interface LeadRuleDefaultsInput {
  /** `env.user.has_group('crm.group_use_lead')`. */
  readonly useLeadGroup: boolean;
}

export interface LeadRuleDefaults {
  readonly active: true;
  readonly leadCreationBasis: 'attendee';
  readonly leadCreationTrigger: 'create';
  readonly leadType: LeadType;
}

/**
 * Field defaults (event_lead_rule.py:72, :77-89, :103-106): a rule is active,
 * per attendee, triggered at creation, and its lead type follows the
 * `crm.group_use_lead` group.
 */
export function computeLeadRuleDefaults(input: LeadRuleDefaultsInput): LeadRuleDefaults {
  return {
    active: true,
    leadCreationBasis: 'attendee',
    leadCreationTrigger: 'create',
    leadType: input.useLeadGroup ? 'lead' : 'opportunity',
  };
}

export interface LeadSalesTeamOnchangeInput {
  /** `self.lead_sales_team_id.id`; null when unset. */
  readonly leadSalesTeamId: bigint | null;
  /** `self.lead_sales_team_id.user_id.id`; null when the team has none. */
  readonly teamUserId: bigint | null;
  /** `self.lead_user_id.id`, the current value. */
  readonly leadUserId: bigint | null;
}

/**
 * `_onchange_lead_sales_team_id` (event_lead_rule.py:113-116): a sales team
 * with a salesperson replaces the rule's salesperson; otherwise the value is
 * kept.
 */
export function onchangeLeadSalesTeamId(input: LeadSalesTeamOnchangeInput): bigint | null {
  if (input.leadSalesTeamId && input.teamUserId) {
    return input.teamUserId;
  }
  return input.leadUserId;
}

export interface LeadRuleFilter {
  /** `company_id.id`; null when unset. */
  readonly companyId: bigint | null;
  /** `event_id.id`; null when unset. */
  readonly eventId: bigint | null;
  /** `event_type_ids.ids`. */
  readonly eventTypeIds: readonly bigint[];
  /**
   * `literal_eval(event_registration_filter)`; null when unset. Parsing the
   * Text field stays in the caller, like the search it mimics.
   */
  readonly eventRegistrationFilter: Domain | null;
}

export interface FilterRegistration {
  readonly id: bigint;
  /** `company_id.id` (related to the event's company). */
  readonly companyId: bigint | null;
  readonly eventId: bigint | null;
  /** `event_id.event_type_id.id`. */
  readonly eventTypeId: bigint | null;
}

export interface FilterRegistrationsInput<R extends FilterRegistration> {
  readonly registrations: readonly R[];
  readonly rule: LeadRuleFilter;
  /**
   * Odoo's `filtered_domain(domain)`. Without it the domain is returned as
   * `pendingDomain` for the caller to apply (documented gap).
   */
  readonly matchesDomain?: (registration: R, domain: Domain) => boolean;
}

export interface FilterRegistrationsResult<R> {
  readonly registrations: readonly R[];
  /** The registration domain when no `matchesDomain` was given, else null. */
  readonly pendingDomain: Domain | null;
}

/**
 * `_filter_registrations` (event_lead_rule.py:202-229): the rule's
 * registration domain first (an empty domain and the '[]' text are skipped),
 * then the company when set, then the event or event type (OR between the
 * two) when either is set.
 */
export function filterRegistrations<R extends FilterRegistration>(
  input: FilterRegistrationsInput<R>,
): FilterRegistrationsResult<R> {
  const { rule } = input;
  let registrations = input.registrations;
  let pendingDomain: Domain | null = null;

  const domain = rule.eventRegistrationFilter;
  if (domain && domain.length > 0) {
    if (input.matchesDomain) {
      registrations = registrations.filter((registration) =>
        input.matchesDomain?.(registration, domain),
      );
    } else {
      pendingDomain = domain;
    }
  }

  const companyOk = (registration: R): boolean =>
    rule.companyId ? registration.companyId === rule.companyId : true;
  const eventOrEventTypeOk = (registration: R): boolean => {
    if (!rule.eventId && rule.eventTypeIds.length === 0) {
      return true;
    }
    return (
      registration.eventId === rule.eventId ||
      (registration.eventTypeId !== null && rule.eventTypeIds.includes(registration.eventTypeId))
    );
  };

  return {
    registrations: registrations.filter(
      (registration) => companyOk(registration) && eventOrEventTypeOk(registration),
    ),
    pendingDomain,
  };
}

export interface ExistingLeadRegistrations {
  /** `lead.event_lead_rule_id.id`; null when no rule is linked. */
  readonly eventLeadRuleId: bigint | null;
  /** `lead.registration_ids.ids`. */
  readonly registrationIds: readonly bigint[];
}

export interface RuleRegistrationMatch<R> {
  readonly ruleId: bigint;
  readonly registrations: readonly R[];
  readonly pendingDomain: Domain | null;
}

export interface PlanRuleRegistrationsInput<R extends FilterRegistration> {
  /** Registrations the rules run on, in any order. */
  readonly registrations: readonly R[];
  readonly rules: readonly (LeadRuleFilter & { readonly id: bigint })[];
  /** `crm.lead` search result over (registration_ids, event_lead_rule_id). */
  readonly existingLeads: readonly ExistingLeadRegistrations[];
  readonly matchesDomain?: (registration: R, domain: Domain) => boolean;
}

export interface PlanRuleRegistrationsResult<R> {
  /** One entry per rule, in rule order. */
  readonly matches: readonly RuleRegistrationMatch<R>[];
  /** `new_registrations`: the union of the matches in first-seen order. */
  readonly newRegistrations: readonly R[];
}

/**
 * The first two steps of `_run_on_registrations` (event_lead_rule.py:150-170):
 * registrations are sorted by id, registrations already linked to a lead of a
 * rule are skipped for that rule, and the remaining ones are filtered by the
 * rule. The union keeps first-seen order, like `new_registrations |= ...`.
 */
export function planRuleRegistrations<R extends FilterRegistration>(
  input: PlanRuleRegistrationsInput<R>,
): PlanRuleRegistrationsResult<R> {
  const registrations = sortedById(input.registrations);

  const existingByRule = new Map<bigint, Set<bigint>>();
  for (const lead of input.existingLeads) {
    if (lead.eventLeadRuleId === null) {
      continue;
    }
    const existing = existingByRule.get(lead.eventLeadRuleId) ?? new Set<bigint>();
    for (const registrationId of lead.registrationIds) {
      existing.add(registrationId);
    }
    existingByRule.set(lead.eventLeadRuleId, existing);
  }

  const matches: RuleRegistrationMatch<R>[] = [];
  const seen = new Set<bigint>();
  const newRegistrations: R[] = [];
  for (const rule of input.rules) {
    const existing = existingByRule.get(rule.id) ?? new Set<bigint>();
    const newForRule = registrations.filter((registration) => !existing.has(registration.id));
    const filtered = filterRegistrations({
      registrations: newForRule,
      rule,
      ...(input.matchesDomain ? { matchesDomain: input.matchesDomain } : {}),
    });
    matches.push({
      ruleId: rule.id,
      registrations: filtered.registrations,
      pendingDomain: filtered.pendingDomain,
    });
    for (const registration of filtered.registrations) {
      if (!seen.has(registration.id)) {
        seen.add(registration.id);
        newRegistrations.push(registration);
      }
    }
  }

  return { matches, newRegistrations };
}
