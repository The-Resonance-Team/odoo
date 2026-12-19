// Pure ports of Odoo 20 event.lead.request batching.
// Source: odoo-old/addons/event_crm/models/event_lead_request.py (pinned
// 67611077d3ee): _REGISTRATIONS_BATCH_SIZE (:22), the unique event
// constraint message (:29-32) and _cron_generate_leads (:34-79).
// Searches, the cron trigger, commits, unlinks and the rule execution stay in
// the caller.

import type { RegistrationState } from '@odoo/addon-event';

export const REGISTRATIONS_BATCH_SIZE = 200;
export const EVENT_LEAD_REQUEST_UNIQUE_EVENT_MESSAGE =
  'You can only have one generation request per event at a time.';

export interface LeadRequestRef {
  readonly id: bigint;
  readonly eventId: bigint;
  /** `processed_registration_id`; 0 when unset. */
  readonly processedRegistrationId: number;
}

export interface RequestRegistration {
  readonly id: bigint;
  readonly eventId: bigint;
  readonly state: RegistrationState;
}

export interface LeadRequestBatch {
  readonly requestId: bigint;
  /** The registrations to process, in id order. */
  readonly registrations: readonly RequestRegistration[];
  /** Fewer registrations than the batch size: the request is done. */
  readonly fulfilled: boolean;
  /** The next `processed_registration_id` when not fulfilled. */
  readonly processedRegistrationId: bigint | null;
}

export interface PlanLeadRequestBatchInput {
  readonly request: LeadRequestRef;
  /** Registrations of the request's event, in any order. */
  readonly registrations: readonly RequestRegistration[];
  readonly batchSize?: number;
}

/**
 * The per-request decision of `_cron_generate_leads`
 * (event_lead_request.py:50-65): non draft/cancel registrations with an id
 * above the processed one, id ascending, limited to the batch size. A short
 * batch fulfils the request; otherwise the last id is remembered.
 */
export function planLeadRequestBatch(input: PlanLeadRequestBatchInput): LeadRequestBatch {
  const batchSize = input.batchSize || REGISTRATIONS_BATCH_SIZE;
  const registrations = input.registrations
    .filter(
      (registration) =>
        registration.eventId === input.request.eventId &&
        registration.state !== 'draft' &&
        registration.state !== 'cancel' &&
        registration.id > BigInt(input.request.processedRegistrationId),
    )
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
    .slice(0, batchSize);

  if (registrations.length < batchSize) {
    return {
      requestId: input.request.id,
      registrations,
      fulfilled: true,
      processedRegistrationId: null,
    };
  }
  return {
    requestId: input.request.id,
    registrations,
    fulfilled: false,
    processedRegistrationId: registrations[registrations.length - 1]?.id ?? null,
  };
}

export interface PlanLeadRequestCronInput {
  readonly requests: readonly LeadRequestRef[];
  readonly registrations: readonly RequestRegistration[];
  /** `job_limit`; 100 by default. */
  readonly jobLimit?: number;
  readonly batchSize?: number;
}

export interface PlanLeadRequestCronResult {
  readonly batches: readonly LeadRequestBatch[];
  readonly fulfilledRequestIds: readonly bigint[];
  /** Odoo triggers the cron again while a request is unfinished. */
  readonly triggerAgain: boolean;
}

/**
 * `_cron_generate_leads` (event_lead_request.py:34-79): the first
 * `job_limit` requests by id, each planned as one batch; fulfilled requests
 * are unlinked by the caller and the cron re-triggers while any request is
 * unfinished.
 */
export function planLeadRequestCron(input: PlanLeadRequestCronInput): PlanLeadRequestCronResult {
  const jobLimit = input.jobLimit ?? 100;
  const requests = [...input.requests]
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
    .slice(0, jobLimit);
  const batches = requests.map((request) =>
    planLeadRequestBatch({
      request,
      registrations: input.registrations,
      ...(input.batchSize === undefined ? {} : { batchSize: input.batchSize }),
    }),
  );
  const fulfilledRequestIds = batches
    .filter((batch) => batch.fulfilled)
    .map((batch) => batch.requestId);
  return {
    batches,
    fulfilledRequestIds,
    triggerAgain: batches.some((batch) => !batch.fulfilled),
  };
}
