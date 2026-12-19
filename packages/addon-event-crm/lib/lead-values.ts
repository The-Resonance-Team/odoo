// Pure port of event.registration lead value preparation.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee): _get_lead_values (:185-211).
// The crm.lead create/write stays in the caller.

import { getLeadDescription } from './registration-tools';
import {
  getLeadContactValues,
  type ContactRegistration,
  type LeadContactOptions,
  type LeadContactValues,
} from './registration-contact';
import { findFirstNotNull, sortedById } from './records';
import type { LeadType } from './types';

export interface LeadValueRegistration extends ContactRegistration {
  readonly eventId: bigint;
  readonly utmCampaignId: bigint | null;
  readonly utmSourceId: bigint | null;
  readonly utmMediumId: bigint | null;
}

export interface LeadValueRule {
  readonly id: bigint;
  readonly leadType: LeadType;
  readonly leadUserId: bigint | null;
  readonly leadSalesTeamId: bigint | null;
  readonly leadTagIds: readonly bigint[];
}

export interface LeadValues extends LeadContactValues {
  readonly type: LeadType;
  readonly userId: bigint | null;
  readonly teamId: bigint | null;
  readonly tagIds: readonly bigint[];
  readonly eventLeadRuleId: bigint;
  readonly eventId: bigint;
  readonly registrationIds: readonly bigint[];
  readonly campaignId: bigint | null;
  readonly sourceId: bigint | null;
  readonly mediumId: bigint | null;
  readonly utmReference: string;
  readonly description: string;
}

/**
 * `_get_lead_values` (event_registration.py:185-211): rule configuration,
 * the event and registrations, the first UTM values, then the contact values
 * and the participant description. All registrations are expected to belong
 * to the same event, as in Odoo.
 */
export function getLeadValues(
  registrations: readonly LeadValueRegistration[],
  rule: LeadValueRule,
  contactOptions: LeadContactOptions,
): LeadValues {
  const sorted = sortedById(registrations);
  const eventId = sorted[0]?.eventId ?? null;
  if (eventId === null) {
    throw new Error('getLeadValues needs at least one registration with an event');
  }
  return {
    type: rule.leadType,
    userId: rule.leadUserId,
    teamId: rule.leadSalesTeamId,
    tagIds: rule.leadTagIds,
    eventLeadRuleId: rule.id,
    eventId,
    registrationIds: sorted.map((registration) => registration.id),
    campaignId: findFirstNotNull(sorted.map((registration) => registration.utmCampaignId)),
    sourceId: findFirstNotNull(sorted.map((registration) => registration.utmSourceId)),
    mediumId: findFirstNotNull(sorted.map((registration) => registration.utmMediumId)),
    utmReference: `event.event,${eventId}`,
    ...getLeadContactValues(sorted, contactOptions),
    description: getLeadDescription(sorted, { prefix: 'Participants', lineCounter: true }),
  };
}
