// Pure port of the event.registration write synchronization with leads.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee): _update_leads (:119-183), with _get_lead_tracked_values
// (:310-328) and _get_lead_contact_values (:213-278).
// The writes, the flush and the active_test context stay in the caller.

import {
  getLeadContactValues,
  type ContactRegistration,
  type LeadContactOptions,
  type LeadContactValues,
} from './registration-contact';
import {
  getLeadContactFields,
  getLeadDescriptionFields,
  getLeadDescription,
} from './registration-tools';
import { isOdooTruthy } from './records';
import type { LeadCreationBasis } from './types';

export interface UpdateRegistration extends ContactRegistration {
  /** `registration.lead_ids.ids` (active and archived). */
  readonly leadIds: readonly bigint[];
}

export interface UpdateLead {
  readonly id: bigint;
  readonly eventLeadRuleId: bigint | null;
  readonly leadCreationBasis: LeadCreationBasis | null;
  readonly description: string | null;
  readonly partnerId: bigint | null;
  /** `lead.registration_ids.ids`. */
  readonly registrationIds: readonly bigint[];
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export type LeadWriteValues = Mutable<
  Partial<LeadContactValues> & { readonly description?: string }
>;

export interface PlannedLeadWrite {
  readonly leadIds: readonly bigint[];
  readonly values: LeadWriteValues;
}

export interface PlanLeadUpdatesInput {
  /** Registrations written, with their values after the write. */
  readonly registrations: readonly UpdateRegistration[];
  /** The leads linked to those registrations. */
  readonly leads: readonly UpdateLead[];
  /** Registrations linked to the leads, by id, for the order-based contact values. */
  readonly registrationsById: ReadonlyMap<bigint, ContactRegistration>;
  /** Values given to write. */
  readonly newVals: Readonly<Record<string, unknown>>;
  /** `_get_lead_tracked_values()` before the write, by registration id. */
  readonly trackedVals: ReadonlyMap<bigint, Readonly<Record<string, unknown>>>;
  readonly contactOptions: LeadContactOptions;
}

export interface PlanLeadUpdatesResult {
  /** One write per lead or per batch of leads, in Odoo order. */
  readonly writes: readonly PlannedLeadWrite[];
  /** `new_vals` after Odoo's in-place contact field update on partner change. */
  readonly newVals: Readonly<Record<string, unknown>>;
}

function changed(
  fields: readonly string[],
  newVals: Readonly<Record<string, unknown>>,
  oldVals: Readonly<Record<string, unknown>>,
): boolean {
  return fields.some((field) => (newVals[field] ?? null) !== (oldVals[field] ?? null));
}

/**
 * `_update_leads` (event_registration.py:119-183): attendee-based leads follow
 * their registration's contact and description fields; order-based leads are
 * updated only when the written partner changes. The caller keeps the
 * `event_lead_rule_skip` context, the flush and the active_test filtering.
 */
export function planLeadUpdates(input: PlanLeadUpdatesInput): PlanLeadUpdatesResult {
  const newVals: Record<string, unknown> = { ...input.newVals };
  const writes: PlannedLeadWrite[] = [];
  const leadById = new Map(input.leads.map((lead) => [lead.id, lead]));

  for (const registration of input.registrations) {
    const attendeeLeads = registration.leadIds
      .map((leadId) => leadById.get(leadId))
      .filter(
        (lead): lead is UpdateLead => lead !== undefined && lead.leadCreationBasis === 'attendee',
      );
    if (attendeeLeads.length === 0) {
      continue;
    }

    const oldVals = input.trackedVals.get(registration.id) ?? {};
    if ('partner_id' in newVals) {
      const registrationValues = registration as unknown as Readonly<Record<string, unknown>>;
      for (const field of getLeadContactFields()) {
        if (field !== 'partner_id') {
          newVals[field] = registrationValues[field] ?? null;
        }
      }
    }

    let leadValues: LeadWriteValues = {};
    const updatedContactFields = getLeadContactFields().filter((field) => field in newVals);
    if (changed(updatedContactFields, newVals, oldVals)) {
      leadValues = { ...getLeadContactValues([registration], input.contactOptions) };
    }

    const updatedDescriptionFields = getLeadDescriptionFields().filter((field) => field in newVals);
    if (changed(updatedDescriptionFields, newVals, oldVals)) {
      for (const lead of attendeeLeads) {
        writes.push({
          leadIds: [lead.id],
          values: {
            ...leadValues,
            description: `${lead.description ?? ''}<br/>${getLeadDescription([registration], {
              prefix: 'Updated registrations',
              lineCounter: true,
            })}`,
          },
        });
      }
    } else if (Object.keys(leadValues).length > 0) {
      writes.push({ leadIds: attendeeLeads.map((lead) => lead.id), values: leadValues });
    }
  }

  const leadIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const registration of input.registrations) {
    for (const leadId of registration.leadIds) {
      if (!seen.has(leadId)) {
        seen.add(leadId);
        leadIds.push(leadId);
      }
    }
  }
  const orderLeads = leadIds
    .map((leadId) => leadById.get(leadId))
    .filter((lead): lead is UpdateLead => lead !== undefined && lead.leadCreationBasis === 'order');

  const writtenPartnerId = newVals['partner_id'] ?? null;
  for (const lead of orderLeads) {
    const values: LeadWriteValues = {};
    if (isOdooTruthy(writtenPartnerId)) {
      const linkedRegistrations = lead.registrationIds
        .map((registrationId) => input.registrationsById.get(registrationId))
        .filter((registration): registration is ContactRegistration => registration !== undefined);
      Object.assign(values, getLeadContactValues(linkedRegistrations, input.contactOptions));
      if (!lead.partnerId) {
        values.description = getLeadDescription(linkedRegistrations, {
          prefix: 'Participants',
          lineCounter: true,
        });
      } else if (writtenPartnerId !== lead.partnerId) {
        values.description = `${lead.description ?? ''}<br/>${getLeadDescription(
          linkedRegistrations,
          { prefix: 'Updated registrations', lineCounter: true, lineSuffix: '(updated)' },
        )}`;
      }
    }
    if (Object.keys(values).length > 0) {
      writes.push({ leadIds: [lead.id], values });
    }
  }

  return { writes, newVals };
}
