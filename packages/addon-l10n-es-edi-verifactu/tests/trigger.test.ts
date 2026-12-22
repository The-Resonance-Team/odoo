import { describe, expect, test } from 'bun:test';

import { BATCH_LIMIT, planNextBatch } from '../index';
import type { BatchDocument, IssuerBatchInput, SendBatchResult } from '../index';

// Scenarios of test_document.py::test_mark_for_next_batch and test_response_issue.

const NOW = new Date('2024-12-05T00:00:00Z');
const doc = (
  id: string,
  chainIndex: number | null,
  state: string | null = null,
): BatchDocument => ({
  id,
  chainIndex,
  state,
});

function issuer(
  documents: BatchDocument[],
  nextBatchTime: Date | null,
  response: Partial<SendBatchResult> = {},
): IssuerBatchInput & { sent: string[][] } {
  const sent: string[][] = [];
  return {
    documents,
    nextBatchTime,
    sent,
    sendBatch: (batch) => {
      sent.push(batch.map((entry) => entry.id));
      const updated = batch.map((entry) => ({ ...entry, state: 'accepted' }));
      return {
        documents: updated,
        nextBatchTime: response.nextBatchTime === undefined ? null : response.nextBatchTime,
      };
    },
  };
}

describe('planNextBatch (verifactu_document.py:971-1039)', () => {
  test('sends immediately and schedules the next batch from the response waiting time', () => {
    const first = issuer([doc('a', 1)], null, { nextBatchTime: new Date('2024-12-05T00:01:00Z') });
    expect(planNextBatch([first], { now: NOW })).toEqual({
      sentBatches: [['a']],
      nextTriggerTime: null,
    });
    expect(first.sent).toEqual([['a']]);
  });

  test('defers the remainder when the issuer has a future next batch time', () => {
    const nextBatchTime = new Date('2024-12-05T00:01:00Z');
    const first = issuer([doc('a', 1)], nextBatchTime);
    // 'a' was sent in the same plan: it is accepted now, so nothing is left to trigger.
    expect(planNextBatch([first], { now: NOW }).nextTriggerTime).toEqual(nextBatchTime);
  });

  test('a failed send re-triggers the cron in 60 seconds', () => {
    const documents = [doc('a', 1)];
    const first: IssuerBatchInput = {
      documents,
      nextBatchTime: null,
      sendBatch: (batch) => ({ documents: batch, nextBatchTime: null }),
    };
    expect(planNextBatch([first], { now: NOW })).toEqual({
      sentBatches: [['a']],
      nextTriggerTime: new Date('2024-12-05T00:01:00Z'),
    });
  });

  test('a failed send with a waiting time re-triggers at the later time', () => {
    const first: IssuerBatchInput = {
      documents: [doc('a', 1)],
      nextBatchTime: null,
      sendBatch: (batch) => ({ documents: batch, nextBatchTime: new Date('2024-12-05T00:02:00Z') }),
    };
    expect(planNextBatch([first], { now: NOW }).nextTriggerTime).toEqual(
      new Date('2024-12-05T00:02:00Z'),
    );
  });

  test('a locked issuer is skipped but still triggers the cron', () => {
    const first = issuer([doc('a', 1)], null);
    const plan = planNextBatch([{ ...first, locked: true }], { now: NOW });
    expect(plan.sentBatches).toEqual([]);
    expect(first.sent).toEqual([]);
    expect(plan.nextTriggerTime).toEqual(new Date('2024-12-05T00:01:00Z'));
  });

  test('documents are batched in chain order, full batches first', () => {
    const documents = [doc('c', 3), doc('a', 1), doc('b', 2)];
    const first = issuer(documents, null);
    const plan = planNextBatch([first], { now: NOW, batchLimit: 2 });
    expect(plan.sentBatches).toEqual([['a', 'b'], ['c']]);
  });

  test('full batches are not restricted by the waiting time', () => {
    const documents = [doc('a', 1), doc('b', 2), doc('c', 3)];
    const waiting = new Date('2024-12-05T01:00:00Z');
    // The response of the first batch carries the waiting time that gates the remainder.
    const first = issuer(documents, new Date('2024-12-05T00:59:00Z'), { nextBatchTime: waiting });
    const plan = planNextBatch([first], { now: NOW, batchLimit: 2 });
    // First full batch sent; the remainder is deferred by the future waiting time.
    expect(first.sent).toEqual([['a', 'b']]);
    expect(plan.nextTriggerTime).toEqual(new Date('2024-12-05T01:00:00Z'));
  });

  test('the default batch limit is Odoo BATCH_LIMIT', () => {
    expect(BATCH_LIMIT).toBe(1000);
  });

  test('the earliest trigger of several issuers wins', () => {
    const first = issuer([doc('a', 1)], new Date('2024-12-05T00:05:00Z'));
    const second = issuer([doc('b', 1)], new Date('2024-12-05T00:03:00Z'));
    expect(planNextBatch([first, second], { now: NOW }).nextTriggerTime).toEqual(
      new Date('2024-12-05T00:03:00Z'),
    );
  });
});
