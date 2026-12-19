// Pure ports of the lead window actions of event_crm.
// Source: odoo-old/addons/event_crm/models/event_event.py (pinned
// 67611077d3ee): _compute_lead_count (:17-25), action_view_leads (:27-41) and
// odoo-old/addons/event_crm/models/event_registration.py: _compute_lead_count
// (:18-21), action_view_leads (:36-50).
// The _for_xml_id lookup and _evaluate_context_from_action parsing stay in
// the caller; these functions take the already evaluated action.

import type { Domain } from '@odoo/addon-mail';

export type ActionView = readonly [false | string, string];

export interface LeadWindowAction {
  readonly views: readonly ActionView[];
  readonly context: Readonly<Record<string, unknown>>;
  readonly [key: string]: unknown;
}

/** The event action domain (event_event.py:29). */
export function eventLeadActionDomain(eventId: bigint): Domain {
  return [['event_id', '=', eventId]];
}

/** The registration action domain (event_registration.py:38). */
export function registrationLeadActionDomain(registrationId: bigint): Domain {
  return [['registration_ids', 'in', registrationId]];
}

export interface PrepareLeadActionInput {
  readonly action: LeadWindowAction;
  readonly domain: Domain;
  readonly leadCount: number;
  /** `lead_ids[:1].id` with active_test disabled; read only when the count is one. */
  readonly leadId: bigint | null;
}

/**
 * `action_view_leads` (event_event.py:27-41, event_registration.py:36-50):
 * the domain is replaced, the context keeps its values but forces
 * `active_test: False`, and a single lead opens the form directly while
 * several sort the list view first.
 */
export function prepareLeadAction(input: PrepareLeadActionInput): LeadWindowAction {
  const action: LeadWindowAction = {
    ...input.action,
    domain: input.domain,
    context: { ...input.action.context, active_test: false },
  };
  if (input.leadCount === 1) {
    return {
      ...action,
      views: [[false, 'form']],
      res_id: input.leadId,
    };
  }
  return {
    ...action,
    views: [...action.views].sort(
      (left, right) => Number(left[1] !== 'list') - Number(right[1] !== 'list'),
    ),
  };
}

export interface EventLeadCountRow {
  readonly eventId: bigint;
  readonly count: number;
}

/**
 * `_compute_lead_count` (event_event.py:17-25): the read_group counts by
 * event, zero for events without leads. The grouped search with
 * `active_test: False` is the caller's.
 */
export function computeEventLeadCount(
  eventIds: readonly bigint[],
  rows: readonly EventLeadCountRow[],
): Map<bigint, number> {
  const mapped = new Map(rows.map((row) => [row.eventId, row.count]));
  return new Map(eventIds.map((eventId) => [eventId, mapped.get(eventId) ?? 0]));
}

/**
 * `_compute_lead_count` (event_registration.py:18-21): the number of leads,
 * counted with `active_test: False`; the caller passes that recordset.
 */
export function computeRegistrationLeadCount(leadIds: readonly bigint[]): number {
  return leadIds.length;
}
