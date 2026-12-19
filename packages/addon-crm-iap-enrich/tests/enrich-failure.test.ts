import { describe, expect, test } from 'bun:test';

import {
  ENRICH_ERROR_MESSAGE,
  ENRICH_SUCCESS_MESSAGE,
  NO_CREDIT_TITLE,
  REVEAL_SERVICE_NAME,
  planEnrichFailure,
  planEnrichSuccess,
  shouldSendEnrichNotification,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:83-104 and
// :106-108.

describe('shouldSendEnrichNotification', () => {
  test('notifications are off when the run comes from the cron', () => {
    expect(shouldSendEnrichNotification(false)).toBe(true);
    expect(shouldSendEnrichNotification(true)).toBe(false);
  });
});

describe('planEnrichFailure', () => {
  test('insufficient credit notifies the no-credit payload and re-raises', () => {
    expect(planEnrichFailure('insufficient-credit', true)).toEqual({
      notification: 'no-credit',
      rethrow: true,
    });
  });

  test('insufficient credit still re-raises without notification', () => {
    expect(planEnrichFailure('insufficient-credit', false)).toEqual({
      notification: null,
      rethrow: true,
    });
  });

  test('another error notifies the error message and is swallowed', () => {
    expect(planEnrichFailure('other', true)).toEqual({ notification: 'error', rethrow: false });
  });

  test('another error is swallowed without notification', () => {
    expect(planEnrichFailure('other', false)).toEqual({ notification: null, rethrow: false });
  });

  test('the English source strings are kept', () => {
    expect(REVEAL_SERVICE_NAME).toBe('reveal');
    expect(NO_CREDIT_TITLE).toBe('Not enough credits for Lead Enrichment');
    expect(ENRICH_ERROR_MESSAGE).toBe('An error occurred during lead enrichment');
    expect(ENRICH_SUCCESS_MESSAGE).toBe('The leads/opportunities have successfully been enriched');
  });
});

describe('planEnrichSuccess', () => {
  test('sends the success notification only when enabled', () => {
    expect(planEnrichSuccess(true)).toBe('success');
    expect(planEnrichSuccess(false)).toBeNull();
  });
});
