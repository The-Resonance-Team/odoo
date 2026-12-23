import { describe, expect, test } from 'bun:test';

import {
  HISTORIC_REQUEST_DELAY_MS,
  KSEF_FIRST_DAY,
  historicCompaniesDomain,
  historicWindowDecision,
  inSearchDomain,
  lastHistoricBatch,
  pendingHistoricCompanyIds,
  recentlyRequested,
  requestTodayDecision,
  todayInProgress,
  todayInProgressDomain,
} from '../index';
import { batch, utc } from './helpers';

const now = utc('2026-11-10T10:00:00Z');
const today = utc('2026-11-10T00:00:00Z');
const yesterday = utc('2026-11-09T00:00:00Z');
// Midnight of 2026-11-09 in Warsaw (UTC+1).
const yesterdayMidnight = utc('2026-11-08T23:00:00Z');

describe('requestTodayDecision (_request_today)', () => {
  test('the first request starts yesterday midnight in Polish time', () => {
    const decision = requestTodayDecision({ batches: [], today, now, historicDate: yesterday });
    expect(decision).toEqual({
      kind: 'request',
      dateFrom: yesterdayMidnight,
      dateTo: now,
      source: 'first-request',
      historicDateUpdate: null,
      triggerHistoricInMs: null,
    });
  });

  test('the first request ever also sets the historic date and starts the history', () => {
    const decision = requestTodayDecision({ batches: [], today, now, historicDate: null });
    expect(decision).toMatchObject({
      kind: 'request',
      historicDateUpdate: yesterday,
      triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS,
    });
  });

  test('nothing is requested while a today batch is in progress', () => {
    for (const state of ['requested', 'downloading', 'downloaded'] as const) {
      const decision = requestTodayDecision({
        batches: [batch({ kind: 'today', state })],
        today,
        now,
        historicDate: yesterday,
      });
      expect(decision, state).toEqual({ kind: 'in-progress' });
    }
  });

  test('after a failed batch, the next one restarts where the first started', () => {
    const failed = batch({
      kind: 'today',
      state: 'failed',
      dateFrom: yesterdayMidnight,
      createDate: utc('2026-11-09T08:00:00Z'),
      content: { status: { code: 415 } },
    });
    const later = utc('2026-11-10T13:00:00Z');
    const decision = requestTodayDecision({
      batches: [failed],
      today,
      now: later,
      historicDate: yesterday,
    });
    expect(decision).toMatchObject({
      kind: 'request',
      dateFrom: yesterdayMidnight,
      dateTo: later,
      source: 'first-failed',
    });
  });

  test('after a done batch, the window starts from its high water mark', () => {
    const done = batch({
      kind: 'today',
      state: 'done',
      dateFrom: yesterdayMidnight,
      dateTo: now,
      content: {
        status: { code: 200 },
        package: { parts: [], permanentStorageHwmDate: '2026-11-10T09:00:00+00:00' },
      },
    });
    const decision = requestTodayDecision({ batches: [done], today, now, historicDate: yesterday });
    expect(decision).toMatchObject({
      kind: 'request',
      dateFrom: utc('2026-11-10T09:00:00Z'),
      source: 'last-done-package',
    });
  });

  test('after a truncated batch, from where its export stopped', () => {
    const done = batch({
      kind: 'today',
      state: 'done',
      content: {
        status: { code: 200 },
        package: {
          parts: [],
          isTruncated: true,
          lastPermanentStorageDate: '2026-11-10T08:00:00+00:00',
          permanentStorageHwmDate: '2026-11-10T09:00:00+00:00',
        },
      },
    });
    const decision = requestTodayDecision({ batches: [done], today, now, historicDate: yesterday });
    expect(decision).toMatchObject({ kind: 'request', dateFrom: utc('2026-11-10T08:00:00Z') });
  });

  test('after a done batch where KSeF had nothing yet, from that batch start', () => {
    const done = batch({
      kind: 'today',
      state: 'done',
      dateFrom: yesterdayMidnight,
      content: { status: { code: 420 } },
    });
    const decision = requestTodayDecision({ batches: [done], today, now, historicDate: yesterday });
    expect(decision).toMatchObject({
      kind: 'request',
      dateFrom: yesterdayMidnight,
      source: 'last-done-empty',
    });
  });

  test('the latest done batch wins', () => {
    const older = batch({
      kind: 'today',
      state: 'done',
      createDate: utc('2026-11-09T08:00:00Z'),
      content: { package: { permanentStorageHwmDate: '2026-11-09T08:00:00+00:00' } },
    });
    const newer = batch({
      kind: 'today',
      state: 'done',
      createDate: utc('2026-11-10T08:00:00Z'),
      content: { package: { permanentStorageHwmDate: '2026-11-10T08:00:00+00:00' } },
    });
    const decision = requestTodayDecision({
      batches: [newer, older],
      today,
      now,
      historicDate: yesterday,
    });
    expect(decision).toMatchObject({ kind: 'request', dateFrom: utc('2026-11-10T08:00:00Z') });
  });
});

describe('todayInProgress and recentlyRequested', () => {
  test('only a today batch in progress blocks', () => {
    expect(todayInProgress([batch({ kind: 'historic', state: 'requested' })])).toBe(false);
    expect(todayInProgress([batch({ kind: 'today', state: 'downloaded' })])).toBe(true);
    expect(todayInProgress([batch({ kind: 'today', state: 'failed' })])).toBe(false);
  });

  test('a request within the cooldown is recent', () => {
    const batches = [batch({ dateTo: new Date(now.getTime() - 14 * 60_000) })];
    expect(recentlyRequested(batches, now)).toBe(true);
    const older = [batch({ dateTo: new Date(now.getTime() - 16 * 60_000) })];
    expect(recentlyRequested(older, now)).toBe(false);
  });
});

describe('historicWindowDecision (request_historic)', () => {
  test('the next window goes back 7 days and moves the historic date', () => {
    const decision = historicWindowDecision({
      lastBatch: null,
      sameWindowCount: 0,
      historicDate: yesterday,
    });
    expect(decision).toEqual({
      kind: 'next-window',
      dateFrom: utc('2026-11-01T23:00:00Z'),
      dateTo: yesterdayMidnight,
      nextHistoricDate: utc('2026-11-02T00:00:00Z'),
      failedAttempts: null,
      failedWindow: null,
    });
  });

  test('the last window stops at the first KSeF day', () => {
    const decision = historicWindowDecision({
      lastBatch: null,
      sameWindowCount: 0,
      historicDate: utc('2026-02-03T00:00:00Z'),
    });
    expect(decision).toMatchObject({
      kind: 'next-window',
      dateFrom: utc('2026-01-30T23:00:00Z'),
      dateTo: utc('2026-02-02T23:00:00Z'),
      nextHistoricDate: KSEF_FIRST_DAY,
    });
  });

  test('nothing is requested once the walk reached the first day', () => {
    expect(
      historicWindowDecision({ lastBatch: null, sameWindowCount: 0, historicDate: KSEF_FIRST_DAY }),
    ).toEqual({ kind: 'idle' });
  });

  test('a failed window is requested again below MAX_RETRIES attempts', () => {
    const failed = batch({
      kind: 'historic',
      state: 'failed',
      dateFrom: utc('2026-10-26T00:00:00Z'),
      dateTo: utc('2026-11-02T00:00:00Z'),
      content: { status: { code: 415 } },
    });
    expect(
      historicWindowDecision({ lastBatch: failed, sameWindowCount: 8, historicDate: yesterday }),
    ).toEqual({ kind: 'retry-window', dateFrom: failed.dateFrom, dateTo: failed.dateTo });
  });

  test('after MAX_RETRIES the walk goes on, reporting the given-up window', () => {
    const failed = batch({
      kind: 'historic',
      state: 'failed',
      dateFrom: utc('2026-10-26T00:00:00Z'),
      dateTo: utc('2026-11-02T00:00:00Z'),
      content: { status: { code: 415, description: 'Blad' } },
    });
    const decision = historicWindowDecision({
      lastBatch: failed,
      sameWindowCount: 9,
      historicDate: yesterday,
    });
    expect(decision).toMatchObject({
      kind: 'next-window',
      dateFrom: utc('2026-11-01T23:00:00Z'),
      failedAttempts: 9,
      failedWindow: { error: '415: Blad' },
    });
  });
});

describe('historic batch helpers', () => {
  test('the last historic batch is the latest created', () => {
    const older = batch({ kind: 'historic', createDate: utc('2026-11-01T00:00:00Z') });
    const newer = batch({ kind: 'historic', createDate: utc('2026-11-02T00:00:00Z') });
    expect(lastHistoricBatch([older, newer])?.id).toBe(newer.id);
    expect(lastHistoricBatch([batch({ kind: 'today' })])).toBeNull();
  });

  test('pending companies are those of the historic batches in progress', () => {
    const batches = [
      batch({ kind: 'historic', state: 'requested', companyId: 1 }),
      batch({ kind: 'historic', state: 'downloaded', companyId: 2 }),
      batch({ kind: 'historic', state: 'done', companyId: 3 }),
      batch({ kind: 'today', state: 'requested', companyId: 4 }),
    ];
    expect(pendingHistoricCompanyIds(batches)).toEqual([1, 2]);
  });
});

describe('domain builders', () => {
  test('the today in-progress domain', () => {
    expect(todayInProgressDomain(7)).toEqual([
      ['company_id', '=', 7],
      ['kind', '=', 'today'],
      ['state', 'in', ['requested', 'downloading', 'downloaded']],
    ]);
  });

  test('the historic companies domain', () => {
    expect(historicCompaniesDomain([3, 4])).toEqual([
      ['id', 'not in', [3, 4]],
      ['l10n_pl_edi_batch_historic_date', '>=', KSEF_FIRST_DAY],
    ]);
  });

  test('the computed-field search only supports in and not in', () => {
    expect(inSearchDomain('in', [1, 2])).toEqual([['id', 'in', [1, 2]]]);
    expect(inSearchDomain('not in', [1, 2])).toEqual([['id', 'not in', [1, 2]]]);
    expect(inSearchDomain('=', [1])).toBeNull();
  });
});
