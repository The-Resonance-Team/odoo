import { describe, expect, test } from 'bun:test';

import {
  KSEF_STATUS_MAPPING,
  OFFLINE_RESET_ERROR,
  applyOfflineStatus,
  isOfflineStatus,
  offlineResetError,
  showResetToDraftButton,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:303-317, :342-367; the mapping is l10n_pl_edi account_move.py:377-394.

describe('KSeF status mapping (account_move.py:377-394)', () => {
  test('all twelve codes are mapped', () => {
    expect(Object.keys(KSEF_STATUS_MAPPING)).toHaveLength(12);
    expect(KSEF_STATUS_MAPPING[100].status).toBe('sent');
    expect(KSEF_STATUS_MAPPING[150].status).toBe('sent');
    expect(KSEF_STATUS_MAPPING[200].status).toBe('accepted');
    for (const code of [405, 410, 415, 430, 435, 440, 450, 500, 550]) {
      expect(KSEF_STATUS_MAPPING[code].status).toBe('rejected');
    }
  });
});

describe('apply_offline_status (account_move.py:342-367)', () => {
  test('an accepted answer fills the fields and clears the offline state', () => {
    const result = applyOfflineStatus({
      statusCode: 200,
      referenceNumber: 'OFFLINE-REF',
      ksefNumber: '7492091229-20260403-000000000000-00',
      hasPdf: true,
    });
    expect(result).toEqual({
      kind: 'updated',
      status: 'accepted',
      message: 'KSeF Status: Success (Code: 200). Invoice accepted.',
      values: {
        l10n_pl_edi_status: 'accepted',
        l10n_pl_edi_ref: 'OFFLINE-REF',
        l10n_pl_edi_number: '7492091229-20260403-000000000000-00',
        l10n_pl_edi_header: 'KSeF Status: Success (Code: 200). Invoice accepted.',
        l10n_pl_edi_offline_error: false,
        l10n_pl_edi_offline_next_attempt: false,
      },
      refreshPdf: true,
    });
  });

  test('an accepted answer without PDF refreshes nothing', () => {
    const result = applyOfflineStatus({ statusCode: 200, referenceNumber: 'R' });
    expect(result.kind === 'updated' && result.refreshPdf).toBe(false);
  });

  test('a rejected answer keeps the KSeF number absent', () => {
    const result = applyOfflineStatus({ statusCode: 450, referenceNumber: 'OFFLINE-REF' });
    expect(result.kind).toBe('updated');
    if (result.kind === 'updated') {
      expect(result.status).toBe('rejected');
      expect(result.values.l10n_pl_edi_number).toBeNull();
      expect(result.refreshPdf).toBe(false);
    }
  });

  test('an unknown code returns the UserError message', () => {
    expect(applyOfflineStatus({ statusCode: 999, referenceNumber: 'R' })).toEqual({
      kind: 'unknown',
      code: 999,
      message: 'KSeF returned an unknown invoice status after the submission timed out: 999.',
    });
  });

  test('a missing code renders like Python None', () => {
    expect(applyOfflineStatus({ statusCode: null, referenceNumber: 'R' })).toEqual({
      kind: 'unknown',
      code: null,
      message: 'KSeF returned an unknown invoice status after the submission timed out: None.',
    });
  });

  test('a caller mapping overrides the default', () => {
    const result = applyOfflineStatus({
      statusCode: 42,
      referenceNumber: 'R',
      mapping: { 42: { status: 'sent', message: 'Custom' } },
    });
    expect(result.kind === 'updated' && result.message).toBe('Custom');
  });
});

describe('reset guards (account_move.py:303-317)', () => {
  test('the offline statuses are the two selection values', () => {
    expect(isOfflineStatus('offline_pending')).toBe(true);
    expect(isOfflineStatus('offline_failed')).toBe(true);
    expect(isOfflineStatus('accepted')).toBe(false);
    expect(isOfflineStatus(null)).toBe(false);
  });

  test('an offline invoice cannot be reset to draft or canceled', () => {
    expect(offlineResetError(['accepted', 'offline_pending'])).toBe(OFFLINE_RESET_ERROR);
    expect(offlineResetError(['accepted', null])).toBeNull();
  });

  test('the reset button is hidden for an offline invoice only', () => {
    expect(showResetToDraftButton('offline_pending', true)).toBe(false);
    expect(showResetToDraftButton('offline_failed', true)).toBe(false);
    expect(showResetToDraftButton('rejected', true)).toBe(true);
    expect(showResetToDraftButton('rejected', false)).toBe(false);
  });
});
