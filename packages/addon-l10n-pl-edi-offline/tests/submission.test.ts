import { describe, expect, test } from 'bun:test';

import {
  MISSING_OFFLINE_REFERENCE_MESSAGE,
  offlineReferenceError,
  offlineSentValues,
  reusePreviousSession,
  timeoutRecovery,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:369-405.

describe('offline submission decisions (account_move.py:369-405)', () => {
  test('a previous session is searched before a new sending', () => {
    expect(reusePreviousSession(null, false)).toBe('skip');
    expect(reusePreviousSession('S', true)).toBe('reconcile');
    expect(reusePreviousSession('S', false)).toBe('clear');
  });

  test('a timed-out sending keeps its session and reconciles when found', () => {
    expect(timeoutRecovery('S', true)).toEqual({ sessionId: 'S', reconcile: true });
    expect(timeoutRecovery('S', false)).toEqual({ sessionId: 'S', reconcile: false });
    expect(timeoutRecovery(null, false)).toEqual({ sessionId: null, reconcile: false });
  });

  test('a missing reference is an error', () => {
    expect(offlineReferenceError('OFFLINE-REF')).toBeNull();
    expect(offlineReferenceError(null)).toBe(MISSING_OFFLINE_REFERENCE_MESSAGE);
    expect(offlineReferenceError('')).toBe(MISSING_OFFLINE_REFERENCE_MESSAGE);
  });

  test('a sent invoice keeps its reference and session', () => {
    expect(offlineSentValues({ reference: 'OFFLINE-REF', sessionId: 'S' })).toEqual({
      l10n_pl_edi_status: 'sent',
      l10n_pl_edi_ref: 'OFFLINE-REF',
      l10n_pl_edi_session_id: 'S',
      l10n_pl_edi_offline_error: false,
      l10n_pl_edi_offline_next_attempt: false,
    });
  });
});
