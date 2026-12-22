import { describe, expect, test } from 'bun:test';

import { isMyinvoisSideError, mapMyinvoisError } from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py:578-666
// (Odoo 20 @ 67611077d3ee).

describe('isMyinvoisSideError (myinvois_document.py:660-666)', () => {
  test('a target or a MyInvois-owned reference is a platform error', () => {
    expect(isMyinvoisSideError({ reference: 'whatever', target: 'TIN' })).toBe(true);
    for (const reference of [
      'myinvois_error',
      'document_tin_not_found',
      'submission_too_large',
      'action_forbidden',
      'rate_limit_exceeded',
    ]) {
      expect(isMyinvoisSideError({ reference })).toBe(true);
    }
  });

  test('other errors are ours', () => {
    expect(isMyinvoisSideError({ reference: 'document_tin_mismatch' })).toBe(false);
    expect(isMyinvoisSideError({ reference: 'unknown' })).toBe(false);
  });
});

describe('mapMyinvoisError (myinvois_document.py:578-657)', () => {
  test('a target always gives the generic validation message', () => {
    expect(mapMyinvoisError({ reference: 'Y503', target: 'TIN' })).toBe(
      'An error occurred while validating the invoice: "TIN" is invalid.',
    );
  });

  test('server and MyInvois errors interpolate their details', () => {
    expect(
      mapMyinvoisError({ reference: 'internal_server_error', data: { details: 'boom' } }),
    ).toBe(
      'Server error; If the problem persists, please contact the Odoo support.\nDetails: boom\n',
    );
    expect(mapMyinvoisError({ reference: 'internal_server_error' })).toContain('Details: Unknown');
    expect(mapMyinvoisError({ reference: 'myinvois_error', data: { details: 'nope' } })).toBe(
      'nope\n',
    );
    expect(mapMyinvoisError({ reference: 'myinvois_error' })).toBe('Please try again later.\n');
  });

  test('maps the known references', () => {
    expect(mapMyinvoisError({ reference: 'invalid_tin' })).toContain('your company TIN is correct');
    expect(
      mapMyinvoisError({ reference: 'rate_limit_exceeded', data: '2024-07-15 12:00:00 UTC' }),
    ).toBe(
      'The api request limit has been reached. Please wait until 2024-07-15 12:00:00 UTC to try again.',
    );
    expect(mapMyinvoisError({ reference: 'document_tin_mismatch', data: 'C2584563299' })).toContain(
      'The TIN found in the document is C2584563299',
    );
    expect(mapMyinvoisError({ reference: 'update_forbidden' })).toBe(
      'You do not have the permission to update this invoice.',
    );
    expect(
      mapMyinvoisError({ reference: 'document_too_large', data: { size: 350, max_size: 250 } }),
    ).toBe(
      'This document is too large to be sent to MyInvois (350 KB, the maximum is 250 KB). Please reduce its number of lines.',
    );
  });

  test('missing interpolated values render as None like Python', () => {
    expect(mapMyinvoisError({ reference: 'rate_limit_exceeded' })).toContain('until None');
    expect(mapMyinvoisError({ reference: 'document_too_large' })).toContain(
      '(None KB, the maximum is None KB)',
    );
    // Non-dict data is ignored for the size fields.
    expect(mapMyinvoisError({ reference: 'document_too_large', data: 'oops' })).toContain(
      '(None KB',
    );
  });

  test('unknown references fall back', () => {
    expect(mapMyinvoisError({ reference: 'nope' })).toBe('An unexpected error has occurred.');
  });
});
