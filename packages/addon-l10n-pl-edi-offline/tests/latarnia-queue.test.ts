import { describe, expect, test } from 'bun:test';

import {
  latarniaBlocksSubmission,
  latarniaMessages,
  latarniaPausePlan,
  latarniaStatus,
  latarniaTestMode,
  type LatarniaMessage,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:420-427; ksef_latarnia_service.py:34-44.

const NOW = new Date('2026-03-20T12:00:00Z');

function announce(overrides: Partial<LatarniaMessage>): LatarniaMessage {
  return { version: 1, ...overrides };
}

describe('queue pause (account_move.py:420-427)', () => {
  test('only maintenance and failures block', () => {
    expect(latarniaBlocksSubmission('MAINTENANCE')).toBe(true);
    expect(latarniaBlocksSubmission('FAILURE')).toBe(true);
    expect(latarniaBlocksSubmission('TOTAL_FAILURE')).toBe(true);
    expect(latarniaBlocksSubmission('AVAILABLE')).toBe(false);
    expect(latarniaBlocksSubmission(null)).toBe(false);
  });

  test('a blocked queue retries at the announced end', () => {
    expect(
      latarniaPausePlan({
        status: 'FAILURE',
        activeMessage: announce({ end: '2026-03-20T14:00:00+00:00' }),
        queuedMoveIds: ['m1', 'm2'],
        now: NOW,
      }),
    ).toEqual({
      blocked: true,
      retryAt: new Date('2026-03-20T14:00:00Z'),
      moveIds: ['m1', 'm2'],
    });
  });

  test('without an end it retries in twenty minutes', () => {
    const plan = latarniaPausePlan({
      status: 'TOTAL_FAILURE',
      activeMessage: announce({ type: 'FAILURE_START' }),
      queuedMoveIds: ['m1'],
      now: NOW,
    });
    expect(plan.retryAt?.toISOString()).toBe('2026-03-20T12:20:00.000Z');
  });

  test('nothing queued means nothing to defer', () => {
    expect(
      latarniaPausePlan({
        status: 'MAINTENANCE',
        activeMessage: announce({ end: '2026-03-20T14:00:00+00:00' }),
        queuedMoveIds: [],
        now: NOW,
      }),
    ).toEqual({ blocked: true, retryAt: null, moveIds: [] });
  });

  test('an available Latarnia does not block', () => {
    expect(
      latarniaPausePlan({
        status: 'AVAILABLE',
        activeMessage: null,
        queuedMoveIds: ['m1'],
        now: NOW,
      }),
    ).toEqual({ blocked: false, retryAt: null, moveIds: [] });
  });
});

describe('Latarnia service (ksef_latarnia_service.py:34-44)', () => {
  // test_l10n_pl_offline_mode.py:27-45.
  test('test mode stubs the Latarnia and ignores the answer', () => {
    expect(latarniaTestMode('test')).toBe(true);
    expect(latarniaTestMode('prod')).toBe(false);
    expect(latarniaTestMode(null)).toBe(false);
    expect(latarniaStatus('test', { status: 'TOTAL_FAILURE' })).toEqual({ status: 'AVAILABLE' });
    expect(latarniaMessages('test', [{ eventId: 1 }])).toEqual([]);
  });

  test('prod mode keeps a dict status and a list of messages only', () => {
    expect(latarniaStatus('prod', { status: 'TOTAL_FAILURE' })).toEqual({
      status: 'TOTAL_FAILURE',
    });
    expect(latarniaStatus('prod', ['x'])).toBeNull();
    expect(latarniaStatus('prod', null)).toBeNull();
    expect(latarniaMessages('prod', [{ eventId: 1 }])).toEqual([{ eventId: 1 }]);
    expect(latarniaMessages('prod', { eventId: 1 })).toBeNull();
  });
});
