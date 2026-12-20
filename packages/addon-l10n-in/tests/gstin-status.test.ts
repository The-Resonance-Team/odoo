import { describe, expect, test } from 'bun:test';

import { GSTIN_STATUS_ERROR, gstinStatusOutcome } from '@odoo/addon-l10n-in';

describe('GSTIN status response mapping (test_check_status.py)', () => {
  const vat = '36AAACM4154G1ZO';
  const outcome = (
    response: Parameters<typeof gstinStatusOutcome>[0]['response'],
    isProduction = true,
  ) => gstinStatusOutcome({ response, vat, isProduction });

  test('active data verifies the GSTIN', () => {
    expect(outcome({ data: { sts: 'Active' } })).toEqual({
      kind: 'verified',
      status: true,
      message: null,
    });
    expect(outcome({ data: { sts: 'active' } })).toEqual({
      kind: 'verified',
      status: true,
      message: null,
    });
  });

  test('a cancelled GSTIN is unverified with the effective date when present', () => {
    expect(outcome({ data: { sts: 'Cancelled', cxdt: '2024-01-15' } })).toEqual({
      kind: 'verified',
      status: false,
      message: `GSTIN ${vat} is Cancelled and Effective from 2024-01-15.`,
    });
    expect(outcome({ data: { sts: 'Cancelled', cxdt: 'not a date' } })).toEqual({
      kind: 'verified',
      status: false,
      message: `GSTIN ${vat} is Cancelled, effective date is not available.`,
    });
  });

  test('the test environment appends a warning', () => {
    expect(outcome({ data: { sts: 'Suspended' } }, false)).toEqual({
      kind: 'verified',
      status: false,
      message:
        `GSTIN ${vat} is Suspended, effective date is not available.` +
        ' Warning: You are currently in a test environment. The result is a dummy.',
    });
  });

  test('an invalid GSTIN error is singled out', () => {
    expect(outcome({ error: [{ code: 'SWEB_9035', message: 'Invalid GSTIN / UID' }] })).toEqual({
      kind: 'invalid-gstin',
    });
  });

  test('other errors become [code] message strings', () => {
    expect(outcome({ error: [{ code: 'FO8000', message: 'No records found' }] })).toEqual({
      kind: 'error',
      messages: ['[FO8000] No records found'],
    });
    expect(outcome({ error: [{ code: undefined, message: undefined }] })).toEqual({
      kind: 'error',
      messages: [`[Unknown] ${GSTIN_STATUS_ERROR}`],
    });
    expect(outcome({})).toEqual({ kind: 'error', messages: [GSTIN_STATUS_ERROR] });
  });

  test('no-credit leaves the status untouched', () => {
    expect(outcome({ error: [{ code: 'no-credit' }], data: { sts: 'Active' } })).toEqual({
      kind: 'no-credit',
    });
  });
});
