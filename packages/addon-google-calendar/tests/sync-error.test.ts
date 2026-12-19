import { describe, expect, test } from 'bun:test';

import { computeGoogleSyncErrorReason, isHandledGoogleError, NON_ORGANIZER_REASON } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/google_event_sync.py
//   _google_error_handling :267-315 (pinned 67611077d3ee).

describe('isHandledGoogleError', () => {
  test('only 400 and 403 responses are handled', () => {
    expect(isHandledGoogleError(400)).toBe(true);
    expect(isHandledGoogleError(403)).toBe(true);
    expect(isHandledGoogleError(401)).toBe(false);
    expect(isHandledGoogleError(500)).toBe(false);
  });
});

describe('computeGoogleSyncErrorReason', () => {
  // :286-290.
  test('a forbidden non-organizer 403 has its own reason', () => {
    expect(
      computeGoogleSyncErrorReason({
        statusCode: 403,
        responseText: '{"reason": "forbiddenForNonOrganizer"}',
        errorMessage: 'ignored',
      }),
    ).toBe(NON_ORGANIZER_REASON);
  });
  test('other errors explain the Google message', () => {
    expect(
      computeGoogleSyncErrorReason({
        statusCode: 400,
        responseText: '',
        errorMessage: 'Bad request',
      }),
    ).toBe('Google gave the following explanation: Bad request');
    expect(
      computeGoogleSyncErrorReason({ statusCode: 403, responseText: '', errorMessage: null }),
    ).toBe('Google gave the following explanation: None');
  });
});
