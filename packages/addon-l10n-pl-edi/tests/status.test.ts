import { describe, expect, test } from 'bun:test';

import {
  KSEF_DETACH_FIELDS,
  KSEF_RESET_FIELDS,
  KSEF_STATUS_MAPPING,
  ksefStatusUpdate,
  shouldResetKsefFields,
  showResetToDraft,
} from '@odoo/addon-l10n-pl-edi';

// account_move.py:377-453, 555-588.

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

  test('550 rejects the invoice (test_l10n_pl_edi.py:1392-1404)', () => {
    const update = ksefStatusUpdate(550, 'Canceled by KSeF');
    expect(update.kind).toBe('update');
    if (update.kind === 'update') {
      expect(update.status).toBe('rejected');
      expect(update.message).toContain('Code: 550');
      // 550 does not append the description, only 500 does
      expect(update.message).not.toContain('Canceled by KSeF');
    }
  });

  test('200 accepts and keeps the KSeF number', () => {
    const update = ksefStatusUpdate(200, 'OK', 'KSEF-1');
    expect(update).toEqual({
      kind: 'update',
      status: 'accepted',
      message: 'KSeF Status: Success (Code: 200). Invoice accepted.',
      ksefNumber: 'KSEF-1',
    });
  });

  test('500 appends the KSeF description, with the default when absent', () => {
    const withDescription = ksefStatusUpdate(500, 'Boom');
    expect(withDescription.kind === 'update' && withDescription.message).toBe(
      'KSeF Status: Error (Code: 500). Unknown error. Boom',
    );
    const without = ksefStatusUpdate(500);
    expect(without.kind === 'update' && without.message).toBe(
      'KSeF Status: Error (Code: 500). Unknown error. No description provided.',
    );
  });

  test('an unknown code only sets a header', () => {
    expect(ksefStatusUpdate(999)).toEqual({
      kind: 'unknown',
      message: 'Unknown status received from KSeF (Code: 999): No description provided.',
    });
    expect(ksefStatusUpdate(999, 'Odd')).toEqual({
      kind: 'unknown',
      message: 'Unknown status received from KSeF (Code: 999): Odd',
    });
    expect(ksefStatusUpdate(null)).toEqual({
      kind: 'unknown',
      message: 'Unknown status received from KSeF (Code: None): No description provided.',
    });
  });
});

describe('reset to draft (account_move.py:555-588)', () => {
  test('only a rejected Polish invoice is cleared', () => {
    expect(shouldResetKsefFields({ countryCode: 'PL', status: 'rejected' })).toBe(true);
    expect(shouldResetKsefFields({ countryCode: 'DE', status: 'rejected' })).toBe(false);
    expect(shouldResetKsefFields({ countryCode: 'PL', status: 'accepted' })).toBe(false);
    expect(shouldResetKsefFields({ countryCode: 'PL', status: null })).toBe(false);
  });

  test("the cleared fields are Odoo's five", () => {
    expect(KSEF_RESET_FIELDS).toEqual([
      'l10n_pl_edi_status',
      'l10n_pl_edi_number',
      'l10n_pl_edi_ref',
      'l10n_pl_edi_session_id',
      'l10n_pl_edi_header',
    ]);
  });

  test('sent and accepted invoices hide the reset button', () => {
    expect(showResetToDraft('sent', true)).toBe(false);
    expect(showResetToDraft('accepted', true)).toBe(false);
    expect(showResetToDraft('rejected', true)).toBe(true);
    expect(showResetToDraft(null, true)).toBe(true);
    expect(showResetToDraft('rejected', false)).toBe(false);
  });

  test('the detached fields are the two binaries', () => {
    expect(KSEF_DETACH_FIELDS).toEqual(['l10n_pl_edi_attachment_file', 'l10n_pl_edi_upo_file']);
  });
});
