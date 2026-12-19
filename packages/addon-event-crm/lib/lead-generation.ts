// Pure ports of the event_crm lead generation flow.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee):
//   _apply_lead_generation_rules :96-117
//   _run_on_registrations        :118-196 is composed from
//     planRuleRegistrations (addon-event-crm/lib/lead-rule), getLeadGrouping
//     (registration-tools) and getLeadValues (lead-values).
// The crm.lead create and the lead updates stay in the caller.

import type { Domain } from '@odoo/addon-mail';

import type { RegistrationState } from '@odoo/addon-event';

import {
  getLeadValues,
  type LeadValues,
  type LeadValueRegistration,
  type LeadValueRule,
} from './lead-values';
import {
  planRuleRegistrations,
  type ExistingLeadRegistrations,
  type FilterRegistration,
  type LeadRuleFilter,
} from './lead-rule';
import type { LeadContactOptions } from './registration-contact';
import { getLeadGrouping, type GroupingRegistration } from './registration-tools';
import { sortedById } from './records';
import type { LeadCreationBasis, LeadCreationTrigger } from './types';

export interface GenerationRegistration {
  readonly id: bigint;
  readonly state: RegistrationState;
}

export interface GenerationRule {
  readonly id: bigint;
  readonly leadCreationTrigger: LeadCreationTrigger;
}

export interface LeadGenerationPass<R> {
  readonly trigger: LeadCreationTrigger;
  readonly rules: readonly GenerationRule[];
  readonly registrations: readonly R[];
}

export interface PlanLeadGenerationInput<R extends GenerationRegistration> {
  readonly registrations: readonly R[];
  /** Every candidate rule, or exactly the rules given to Odoo when `explicitRules`. */
  readonly rules: readonly GenerationRule[];
  /** True when Odoo was called with an explicit `event_lead_rules`. */
  readonly explicitRules?: boolean;
}

export interface PlanLeadGenerationResult<R> {
  /** The trigger search domain when Odoo searched the rules, else null. */
  readonly searchTriggers: readonly LeadCreationTrigger[] | null;
  /** One pass per non-empty rule set, in Odoo's execution order. */
  readonly passes: readonly LeadGenerationPass<R>[];
}

/**
 * `_apply_lead_generation_rules` (event_registration.py:96-117): without
 * explicit rules, the search keeps create rules plus confirm/done rules only
 * when open/done registrations exist. Create rules then run on every
 * registration, confirm rules on the open ones and done rules on the done
 * ones. Rulesets are applied through `_run_on_registrations`, one call per
 * trigger.
 */
export function planLeadGeneration<R extends GenerationRegistration>(
  input: PlanLeadGenerationInput<R>,
): PlanLeadGenerationResult<R> {
  const open = input.registrations.filter((registration) => registration.state === 'open');
  const done = input.registrations.filter((registration) => registration.state === 'done');

  let rules = input.rules;
  let searchTriggers: LeadCreationTrigger[] | null = null;
  if (!input.explicitRules) {
    searchTriggers = ['create'];
    if (open.length > 0) {
      searchTriggers.push('confirm');
    }
    if (done.length > 0) {
      searchTriggers.push('done');
    }
    rules = input.rules.filter((rule) => searchTriggers?.includes(rule.leadCreationTrigger));
  }

  const passes: LeadGenerationPass<R>[] = [];
  const createRules = rules.filter((rule) => rule.leadCreationTrigger === 'create');
  if (createRules.length > 0) {
    passes.push({ trigger: 'create', rules: createRules, registrations: input.registrations });
  }
  if (open.length > 0) {
    const confirmRules = rules.filter((rule) => rule.leadCreationTrigger === 'confirm');
    if (confirmRules.length > 0) {
      passes.push({ trigger: 'confirm', rules: confirmRules, registrations: open });
    }
  }
  if (done.length > 0) {
    const doneRules = rules.filter((rule) => rule.leadCreationTrigger === 'done');
    if (doneRules.length > 0) {
      passes.push({ trigger: 'done', rules: doneRules, registrations: done });
    }
  }
  return { searchTriggers, passes };
}

export interface RuleLeadPlan extends LeadValueRule, LeadRuleFilter {
  readonly leadCreationBasis: LeadCreationBasis;
}

export interface PlanRuleLeadValuesInput<
  R extends FilterRegistration & GroupingRegistration & LeadValueRegistration,
> {
  /** Registrations the rules run on, in any order. */
  readonly registrations: readonly R[];
  readonly rules: readonly RuleLeadPlan[];
  /** `crm.lead` search result over (registration_ids, event_lead_rule_id). */
  readonly existingLeads: readonly ExistingLeadRegistrations[];
  readonly matchesDomain?: (registration: R, domain: Domain) => boolean;
  readonly contactOptions: LeadContactOptions;
}

export interface PlanRuleLeadValuesResult {
  /** Values for every lead to create, in rule then id/group order. */
  readonly leadValues: readonly LeadValues[];
  /** Rules whose registration domain was not applied (no `matchesDomain`). */
  readonly pendingDomains: readonly { readonly ruleId: bigint; readonly domain: Domain }[];
}

/**
 * The lead-creating part of `_run_on_registrations` (event_lead_rule.py:
 * 150-196): per rule, the filtered registrations are either turned into one
 * lead value per registration (attendee basis) or grouped by event and create
 * date, then one lead value per event group (order basis). The update branch
 * needs an existing group lead, which the event-only grouping never returns;
 * it is left to the caller.
 */
export function planRuleLeadValues<
  R extends FilterRegistration & GroupingRegistration & LeadValueRegistration,
>(input: PlanRuleLeadValuesInput<R>): PlanRuleLeadValuesResult {
  const { matches, newRegistrations } = planRuleRegistrations({
    registrations: input.registrations,
    rules: input.rules,
    existingLeads: input.existingLeads,
    ...(input.matchesDomain ? { matchesDomain: input.matchesDomain } : {}),
  });
  const matchesByRule = new Map(matches.map((match) => [match.ruleId, match]));

  const orderBasedRules = input.rules.filter((rule) => rule.leadCreationBasis === 'order');
  const grouping = getLeadGrouping(
    newRegistrations,
    orderBasedRules,
    matches.map((match) => ({ ruleId: match.ruleId, registrations: match.registrations })),
  );

  const leadValues: LeadValues[] = [];
  for (const rule of input.rules) {
    const ruleRegistrations = matchesByRule.get(rule.id)?.registrations ?? [];
    if (rule.leadCreationBasis === 'attendee') {
      for (const registration of sortedById(ruleRegistrations)) {
        leadValues.push(getLeadValues([registration], rule, input.contactOptions));
      }
      continue;
    }
    for (const group of grouping.get(rule.id) ?? []) {
      if (group.registrations.length === 0) {
        continue;
      }
      // grouped('event_id') keeps one entry per event; the group is already per event.
      const byEvent = new Map<bigint, R[]>();
      for (const registration of group.registrations) {
        const eventRegistrations = byEvent.get(registration.eventId) ?? [];
        eventRegistrations.push(registration);
        byEvent.set(registration.eventId, eventRegistrations);
      }
      for (const eventRegistrations of byEvent.values()) {
        leadValues.push(getLeadValues(eventRegistrations, rule, input.contactOptions));
      }
    }
  }

  return {
    leadValues,
    pendingDomains: matches
      .filter(
        (match): match is typeof match & { pendingDomain: Domain } => match.pendingDomain !== null,
      )
      .map((match) => ({ ruleId: match.ruleId, domain: match.pendingDomain })),
  };
}
