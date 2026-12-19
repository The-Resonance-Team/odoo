// Pure ports of the event lead generation entry point.
// Source: odoo-old/addons/event_crm/models/event_event.py (pinned
// 67611077d3ee): action_generate_leads (:43-82).
// The group check, the registration search, the request create, the cron
// trigger and the rule execution stay in the caller.

import { REGISTRATIONS_BATCH_SIZE } from './lead-request';

export const EVENT_MANAGER_ERROR = 'Only Event Managers are allowed to re-generate all leads.';

export interface EventLeadGenerationInput {
  /** `env.user.has_group('event.group_event_manager')`. */
  readonly hasManagerGroup: boolean;
  /** `search_count` of the events' registrations not draft or cancel. */
  readonly registrationCount: number;
  /** `event.lead.request._REGISTRATIONS_BATCH_SIZE`; 200 by default. */
  readonly batchSize?: number;
}

export type EventLeadGenerationPlan = { readonly mode: 'sync' } | { readonly mode: 'request' };

/**
 * The branch of `action_generate_leads` (event_event.py:48-71): only event
 * managers may run it, and a registration count at or below the batch size is
 * processed synchronously; above it a generation request is created for the
 * cron. Odoo raises UserError; the port throws a plain Error with its message.
 */
export function planEventLeadGeneration(input: EventLeadGenerationInput): EventLeadGenerationPlan {
  if (!input.hasManagerGroup) {
    throw new Error(EVENT_MANAGER_ERROR);
  }
  const batchSize = input.batchSize || REGISTRATIONS_BATCH_SIZE;
  return input.registrationCount <= batchSize ? { mode: 'sync' } : { mode: 'request' };
}

export interface LeadGenerationNotification {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'info';
    readonly sticky: false;
    readonly message: string;
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
}

/**
 * The notification messages of `action_generate_leads`
 * (event_event.py:61-81): the synchronous run reports the created lead count
 * or its failure, the asynchronous one only acknowledges the request.
 */
export function computeLeadGenerationNotification(
  input: { readonly mode: 'sync'; readonly leadsCount: number } | { readonly mode: 'request' },
): LeadGenerationNotification {
  const message =
    input.mode === 'request'
      ? "Got it! We've noted your request. Your leads will be created soon!"
      : input.leadsCount > 0
        ? `Yee-ha, ${input.leadsCount} Leads have been created!`
        : 'Aww! No Leads created, check your Lead Generation Rules and try again.';
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'info',
      sticky: false,
      message,
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}
