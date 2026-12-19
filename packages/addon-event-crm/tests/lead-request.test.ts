import { describe, expect, test } from 'bun:test';

import {
  EVENT_LEAD_REQUEST_UNIQUE_EVENT_MESSAGE,
  planLeadRequestBatch,
  planLeadRequestCron,
  REGISTRATIONS_BATCH_SIZE,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_lead_request.py
// (_cron_generate_leads, :34-79) and the batching case of
// odoo-old/addons/event_crm/tests/test_event_crm_flow.py
// (test_action_generate_leads, batch size patched to 4).

describe('constants (event_lead_request.py:22, 29-32)', () => {
  test("the batch size is 200 and the constraint message is Odoo's", () => {
    expect(REGISTRATIONS_BATCH_SIZE).toBe(200);
    expect(EVENT_LEAD_REQUEST_UNIQUE_EVENT_MESSAGE).toBe(
      'You can only have one generation request per event at a time.',
    );
  });
});

describe('planLeadRequestBatch (event_lead_request.py:50-65)', () => {
  const registrations = [
    { id: 1n, eventId: 1n, state: 'open' as const },
    { id: 2n, eventId: 1n, state: 'done' as const },
    { id: 3n, eventId: 1n, state: 'draft' as const },
    { id: 4n, eventId: 1n, state: 'cancel' as const },
    { id: 5n, eventId: 1n, state: 'open' as const },
    { id: 6n, eventId: 2n, state: 'open' as const },
  ];

  test('a short batch fulfils the request', () => {
    const batch = planLeadRequestBatch({
      request: { id: 1n, eventId: 1n, processedRegistrationId: 0 },
      registrations,
      batchSize: 4,
    });
    expect(batch.registrations.map((registration) => registration.id)).toEqual([1n, 2n, 5n]);
    expect(batch.fulfilled).toBe(true);
    expect(batch.processedRegistrationId).toBeNull();
  });

  test('a full batch is not fulfilled and remembers the last id', () => {
    const more = [...registrations, { id: 7n, eventId: 1n, state: 'open' as const }];
    const batch = planLeadRequestBatch({
      request: { id: 1n, eventId: 1n, processedRegistrationId: 0 },
      registrations: more,
      batchSize: 4,
    });
    expect(batch.registrations.map((registration) => registration.id)).toEqual([1n, 2n, 5n, 7n]);
    expect(batch.fulfilled).toBe(false);
    expect(batch.processedRegistrationId).toBe(7n);
  });

  test('the processed id resumes the batch', () => {
    const batch = planLeadRequestBatch({
      request: { id: 1n, eventId: 2n, processedRegistrationId: 5 },
      registrations,
      batchSize: 4,
    });
    expect(batch.registrations.map((registration) => registration.id)).toEqual([6n]);
  });

  test('the default batch size is 200', () => {
    const batch = planLeadRequestBatch({
      request: { id: 1n, eventId: 1n, processedRegistrationId: 0 },
      registrations,
    });
    expect(batch.fulfilled).toBe(true);
  });
});

describe('planLeadRequestCron (event_lead_request.py:34-79)', () => {
  // Odoo case: test_action_generate_leads, batch size 4 over 5 registrations:
  // the first run creates 4 leads and re-triggers, the second completes.
  const registrations = [1, 2, 3, 4, 5].map((id) => ({
    id: BigInt(id),
    eventId: 1n,
    state: 'open' as const,
  }));

  test('the first run processes one full batch and asks for another run', () => {
    const plan = planLeadRequestCron({
      requests: [{ id: 1n, eventId: 1n, processedRegistrationId: 0 }],
      registrations,
      batchSize: 4,
    });
    expect(plan.batches[0].registrations).toHaveLength(4);
    expect(plan.fulfilledRequestIds).toEqual([]);
    expect(plan.triggerAgain).toBe(true);
  });

  test('the second run completes the request and stops the cron', () => {
    const plan = planLeadRequestCron({
      requests: [{ id: 1n, eventId: 1n, processedRegistrationId: 4 }],
      registrations,
      batchSize: 4,
    });
    expect(plan.batches[0].registrations.map((registration) => registration.id)).toEqual([5n]);
    expect(plan.fulfilledRequestIds).toEqual([1n]);
    expect(plan.triggerAgain).toBe(false);
  });

  test('the job limit keeps the first requests by id', () => {
    const plan = planLeadRequestCron({
      requests: [
        { id: 2n, eventId: 1n, processedRegistrationId: 0 },
        { id: 1n, eventId: 1n, processedRegistrationId: 4 },
      ],
      registrations,
      batchSize: 4,
      jobLimit: 1,
    });
    expect(plan.batches.map((batch) => batch.requestId)).toEqual([1n]);
    expect(plan.fulfilledRequestIds).toEqual([1n]);
    expect(plan.triggerAgain).toBe(false);
  });
});
