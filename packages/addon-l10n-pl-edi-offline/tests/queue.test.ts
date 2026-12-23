import { describe, expect, test } from 'bun:test';

import {
  RATE_LIMITED_MESSAGE,
  SUBMISSION_FAILED_MESSAGE,
  companyBatch,
  companyRateLimitRetry,
  deferCompanyQueue,
  deferOfflineQueue,
  failureRetryAt,
  isDueForSubmission,
  nextBatchAt,
  offlineQueueDomain,
  postBatchPlan,
  rateLimitRetryAt,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:319-340, :407-465.

const NOW = new Date('2026-03-20T12:00:00Z');

describe('queue selection (account_move.py:410-442)', () => {
  test('the domain selects pending and failed offline invoices', () => {
    expect(offlineQueueDomain()).toEqual([
      ['l10n_pl_edi_status', 'in', ['offline_pending', 'offline_failed']],
    ]);
  });

  test('a move is due when its next attempt is set and not in the future', () => {
    expect(isDueForSubmission(NOW, NOW)).toBe(true);
    expect(isDueForSubmission(new Date(NOW.getTime() - 1000), NOW)).toBe(true);
    expect(isDueForSubmission(new Date(NOW.getTime() + 1000), NOW)).toBe(false);
    expect(isDueForSubmission(null, NOW)).toBe(false);
  });

  test('a company over its rate limit is deferred, a free one is not', () => {
    const nextSend = new Date(NOW.getTime() + 5 * 60 * 1000);
    expect(companyRateLimitRetry(nextSend, NOW)).toEqual(nextSend);
    expect(companyRateLimitRetry(null, NOW)).toBeNull();
    expect(companyRateLimitRetry(new Date(NOW.getTime() - 1), NOW)).toBeNull();
  });

  test('a company sends at most ten invoices per run', () => {
    const moves = Array.from({ length: 12 }, (_, index) => `m${index}`);
    const { batch, remaining } = companyBatch(moves);
    expect(batch).toHaveLength(10);
    expect(remaining).toEqual(['m10', 'm11']);
  });
});

describe('retry dates (account_move.py:424, :449-454, :461)', () => {
  test('an ordinary failure retries in one hour', () => {
    expect(failureRetryAt(NOW).toISOString()).toBe('2026-03-20T13:00:00.000Z');
  });

  test('a rate limit uses Retry-After, or one hour by default', () => {
    expect(rateLimitRetryAt(NOW, 120).toISOString()).toBe('2026-03-20T12:02:00.000Z');
    expect(rateLimitRetryAt(NOW).toISOString()).toBe('2026-03-20T13:00:00.000Z');
    expect(rateLimitRetryAt(NOW, 0).toISOString()).toBe('2026-03-20T13:00:00.000Z');
  });

  test('the next batch is ten minutes later', () => {
    expect(nextBatchAt(NOW).toISOString()).toBe('2026-03-20T12:10:00.000Z');
  });
});

describe('failure deferral (account_move.py:319-340)', () => {
  const retryAt = failureRetryAt(NOW);

  test('the first ordinary failure is logged and deferred', () => {
    const plan = deferOfflineQueue({
      moves: [
        { id: 'm1', status: 'offline_pending' },
        { id: 'm2', status: 'offline_pending' },
      ],
      error: 'KSeF unavailable',
      retryAt,
    });
    expect(plan.failedMoveId).toBe('m1');
    expect(plan.failedMoveValues).toEqual({
      l10n_pl_edi_status: 'offline_failed',
      l10n_pl_edi_offline_error: 'KSeF unavailable',
      l10n_pl_edi_offline_next_attempt: retryAt,
    });
    expect(plan.rateLimitedMoveIds).toEqual([]);
    expect(plan.companyNextSend).toBeNull();
    expect(plan.triggerAt).toEqual(retryAt);
    expect(plan.messageBody).toBe(SUBMISSION_FAILED_MESSAGE);
  });

  test('a rate limit defers the remaining moves and the company', () => {
    const limitedAt = rateLimitRetryAt(NOW, 120);
    const plan = deferOfflineQueue({
      moves: [
        { id: 'm1', status: 'offline_pending' },
        { id: 'm2', status: 'offline_pending' },
        { id: 'm3', status: 'offline_pending' },
      ],
      error: 'Too Many Requests',
      retryAt: limitedAt,
      rateLimited: true,
    });
    expect(plan.rateLimitedMoveIds).toEqual(['m1', 'm2', 'm3']);
    expect(plan.companyNextSend).toEqual(limitedAt);
    expect(plan.messageBody).toBe(RATE_LIMITED_MESSAGE);
  });

  test('a later failure of the same move logs nothing', () => {
    const plan = deferOfflineQueue({
      moves: [{ id: 'm1', status: 'offline_failed' }],
      error: 'boom',
      retryAt,
    });
    expect(plan.messageBody).toBeNull();
  });

  test('an empty move list is a programming error', () => {
    expect(() => deferOfflineQueue({ moves: [], error: 'boom', retryAt })).toThrow();
  });
});

describe('company scheduling (account_move.py:437-465)', () => {
  test('a rate-limited company defers its pending moves to the same date', () => {
    const nextSend = new Date(NOW.getTime() + 120 * 1000);
    expect(deferCompanyQueue(nextSend, ['m1', 'm2'])).toEqual({
      moveIds: ['m1', 'm2'],
      nextAttempt: nextSend,
      triggerAt: nextSend,
    });
  });

  test('after a batch the company waits ten minutes and the rest is deferred', () => {
    const plan = postBatchPlan(NOW, ['m11', 'm12']);
    expect(plan.companyNextSend.toISOString()).toBe('2026-03-20T12:10:00.000Z');
    expect(plan.remaining).toEqual({
      moveIds: ['m11', 'm12'],
      nextAttempt: plan.companyNextSend,
      triggerAt: plan.companyNextSend,
    });
  });

  test('a drained company schedules nothing else', () => {
    expect(postBatchPlan(NOW, []).remaining).toBeNull();
  });
});
