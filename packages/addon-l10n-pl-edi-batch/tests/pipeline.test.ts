import { describe, expect, test } from 'bun:test';

import {
  HISTORIC_REQUEST_DELAY_MS,
  KSEF_BATCH_BUSY_NOTIFICATION,
  KSEF_BATCH_REQUESTED_NOTIFICATION,
  checkStatusDecision,
  downloadRunDecision,
  importFromKsefNotification,
  raiseRetryCount,
  retryDownload,
  runForAllCompanies,
} from '../index';
import { part, utc } from './helpers';

const now = utc('2026-11-10T12:00:00Z');

describe('checkStatusDecision (_cron_check_status)', () => {
  test('a ready package resets the retries and starts the download', () => {
    expect(
      checkStatusDecision({
        state: 'downloading',
        kind: 'today',
        retryCount: 2,
        requestedBatchCount: 1,
      }),
    ).toEqual({
      resetRetryCount: true,
      triggerDownload: true,
      triggerHistoricInMs: null,
      retryCountUpdate: null,
      retryCheckInMs: null,
      triggerCheckAgain: false,
    });
  });

  test('a done historic batch moves the history on in 5 minutes', () => {
    expect(
      checkStatusDecision({
        state: 'done',
        kind: 'historic',
        retryCount: 0,
        requestedBatchCount: 1,
      }),
    ).toMatchObject({ triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS });
    expect(
      checkStatusDecision({ state: 'done', kind: 'today', retryCount: 0, requestedBatchCount: 1 }),
    ).toMatchObject({ triggerHistoricInMs: null });
  });

  test('a still-requested batch counts a retry and is checked again with a backoff', () => {
    expect(
      checkStatusDecision({
        state: 'requested',
        kind: 'today',
        retryCount: 0,
        requestedBatchCount: 1,
      }),
    ).toMatchObject({ retryCountUpdate: 1, retryCheckInMs: 20_000, triggerCheckAgain: false });
    expect(
      checkStatusDecision({
        state: 'requested',
        kind: 'today',
        retryCount: 9,
        requestedBatchCount: 1,
      }),
    ).toMatchObject({ retryCountUpdate: 10, retryCheckInMs: 10_240_000 });
  });

  test('a failed historic batch is requested again', () => {
    expect(
      checkStatusDecision({
        state: 'failed',
        kind: 'historic',
        retryCount: 0,
        requestedBatchCount: 1,
      }),
    ).toMatchObject({ triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS });
  });

  test('a settled batch triggers the check of the next requested one', () => {
    expect(
      checkStatusDecision({
        state: 'downloading',
        kind: 'today',
        retryCount: 0,
        requestedBatchCount: 2,
      }),
    ).toMatchObject({ triggerCheckAgain: true });
  });
});

describe('raiseRetryCount and retryDownload (_raise_retry_count, _retry_download)', () => {
  const base = {
    retryCount: 0,
    content: { status: { code: 200 } },
    parts: [part()],
    dateExpiry: utc('2026-11-12T00:00:00Z'),
    now,
    error: '503 Service Unavailable',
  };

  test('a retry below the limit keeps the content and schedules the next download', () => {
    expect(raiseRetryCount(base)).toEqual({
      retryCount: 1,
      content: { status: { code: 200 } },
      failed: false,
    });
    expect(retryDownload({ ...base, kind: 'today' })).toMatchObject({
      failed: false,
      retryDownloadInMs: 20_000,
      triggerHistoricInMs: null,
    });
  });

  test('after the last retry the batch fails with the Odoo error', () => {
    const outcome = raiseRetryCount({ ...base, retryCount: 9 });
    expect(outcome.failed).toBe(true);
    expect(outcome.retryCount).toBe(10);
    expect(outcome.content).toEqual({
      status: { code: 999, description: 'Odoo Error', details: ['503 Service Unavailable'] },
    });
    expect(retryDownload({ ...base, retryCount: 9, kind: 'today' })).toMatchObject({
      retryDownloadInMs: null,
      triggerHistoricInMs: null,
    });
  });

  test('a failed historic window asks the historic cron again', () => {
    expect(retryDownload({ ...base, retryCount: 9, kind: 'historic' })).toMatchObject({
      failed: true,
      triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS,
    });
  });

  test('an expired package with missing parts fails at once', () => {
    const outcome = raiseRetryCount({ ...base, dateExpiry: utc('2026-11-09T00:00:00Z') });
    expect(outcome.failed).toBe(true);
  });
});

describe('downloadRunDecision (do_download)', () => {
  const base = {
    kind: 'today' as const,
    downloadingBatchIds: [1],
    parts: [part({ decrypted: true }), part({ partNumber: 2 })],
    stateAfterPart: 'downloading' as const,
    retryCount: 0,
    content: { status: { code: 200 } },
    dateExpiry: utc('2026-11-12T00:00:00Z'),
    now,
    error: 'unused',
    partDownloadError: null,
  };

  test('nothing to do without a downloading batch', () => {
    expect(downloadRunDecision({ ...base, downloadingBatchIds: [] })).toEqual({ kind: 'idle' });
  });

  test('one part per run, returning the parts left', () => {
    expect(downloadRunDecision(base)).toEqual({
      kind: 'downloaded-part',
      partIndex: 1,
      remaining: 0,
      triggerImport: false,
    });
  });

  test('the last part triggers the import', () => {
    expect(downloadRunDecision({ ...base, stateAfterPart: 'downloaded' })).toMatchObject({
      triggerImport: true,
    });
  });

  const failure = downloadRunDecision({ ...base, partDownloadError: '503 Service Unavailable' });
  test('a failed part is retried and reports no progress', () => {
    expect(failure).toMatchObject({ kind: 'failed-part', retry: { retryCount: 1, failed: false } });
  });
});

describe('runForAllCompanies (_run_for_all_companies)', () => {
  test('commits each success, rolls back failures, and retries the cron at the earliest rate limit', () => {
    const outcomes = new Map([
      [1, { kind: 'worked' as const, remaining: 2 }],
      [2, { kind: 'rate-limited' as const, retryAfter: 30 }],
      [3, { kind: 'error' as const, message: 'KSeF API Error: 500' }],
      [4, { kind: 'rate-limited' as const, retryAfter: 60 }],
    ]);
    const result = runForAllCompanies({
      companyIds: [1, 2, 3, 4],
      now,
      runCompany: (companyId) => outcomes.get(companyId) ?? { kind: 'worked', remaining: null },
    });
    expect(result.committed).toEqual([1]);
    expect(result.rolledBack).toEqual([2, 3, 4]);
    expect(result.retryAt).toEqual(utc('2026-11-10T12:00:30Z'));
    expect(result.retriggerCron).toBe(true);
    expect(result.progress).toEqual({ done: 1, remaining: 2 });
  });

  test('a rate limit without a delay retries in 60 seconds', () => {
    const result = runForAllCompanies({
      companyIds: [1],
      now,
      runCompany: () => ({ kind: 'rate-limited', retryAfter: null }),
    });
    expect(result.retryAt).toEqual(utc('2026-11-10T12:01:00Z'));
  });

  test('no progress is committed when no company did work', () => {
    const result = runForAllCompanies({
      companyIds: [1],
      now,
      runCompany: () => ({ kind: 'worked', remaining: null }),
    });
    expect(result.committed).toEqual([1]);
    expect(result.progress).toBeNull();
    expect(result.retryAt).toBeNull();
    expect(result.retriggerCron).toBe(false);
  });
});

describe('importFromKsefNotification (action_l10n_pl_edi_import_from_ksef)', () => {
  test('is busy without the lock, in the cooldown or with a today batch in progress', () => {
    expect(
      importFromKsefNotification({
        lockAcquired: false,
        recentlyRequested: false,
        todayInProgress: false,
      }),
    ).toEqual(KSEF_BATCH_BUSY_NOTIFICATION);
    expect(
      importFromKsefNotification({
        lockAcquired: true,
        recentlyRequested: true,
        todayInProgress: false,
      }),
    ).toEqual(KSEF_BATCH_BUSY_NOTIFICATION);
    expect(
      importFromKsefNotification({
        lockAcquired: true,
        recentlyRequested: false,
        todayInProgress: true,
      }),
    ).toEqual(KSEF_BATCH_BUSY_NOTIFICATION);
  });

  test('reports the request once it is made', () => {
    expect(
      importFromKsefNotification({
        lockAcquired: true,
        recentlyRequested: false,
        todayInProgress: false,
      }),
    ).toEqual(KSEF_BATCH_REQUESTED_NOTIFICATION);
    expect(KSEF_BATCH_BUSY_NOTIFICATION).toEqual({
      type: 'info',
      message: 'Bills were just requested from KSeF.',
    });
    expect(KSEF_BATCH_REQUESTED_NOTIFICATION).toEqual({
      type: 'success',
      message: 'Bills requested from KSeF.',
    });
  });
});
