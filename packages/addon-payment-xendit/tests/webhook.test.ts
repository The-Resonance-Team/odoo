import { describe, expect, test } from 'bun:test';

import {
  getReturnTransactionLookup,
  isSuccessfulReturn,
  planReturnHandling,
  strToBool,
  unwrapWebhookData,
} from '../index';

// Ported expectations of odoo-old/addons/payment_xendit/tests/test_processing_flows.py.

const WEBHOOK_DATA = {
  payment_session_id: 'ps-64a8f9c614802d6c402cd82d',
  reference_id: 'tx1',
  status: 'COMPLETED',
  amount: 11100,
  currency: 'IDR',
};

describe('webhook data', () => {
  // test_webhook_notification_unwraps_envelope
  test('unwraps the event envelope', () => {
    expect(unwrapWebhookData({ event: 'payment_session.completed', data: WEBHOOK_DATA })).toEqual({
      event: 'payment_session.completed',
      data: WEBHOOK_DATA,
    });
  });

  // test_webhook_notification_triggers_processing
  test('keeps bare payment data', () => {
    expect(unwrapWebhookData(WEBHOOK_DATA)).toEqual({ event: null, data: WEBHOOK_DATA });
  });
});

describe('str2bool', () => {
  test('parses the Odoo truthy and falsy strings', () => {
    for (const value of ['y', 'yes', '1', 'true', 't', 'on', 'TRUE']) {
      expect(strToBool(value)).toBe(true);
    }
    for (const value of ['n', 'no', '0', 'false', 'f', 'off']) {
      expect(strToBool(value)).toBe(false);
    }
    expect(strToBool(true)).toBe(true);
    expect(strToBool('random', false)).toBe(false);
    expect(() => strToBool('random')).toThrow();
  });

  test('the return route needs a successful flag and an access token', () => {
    expect(isSuccessfulReturn({ success: 'true', accessToken: 'token' })).toBe(true);
    expect(isSuccessfulReturn({ success: true, accessToken: 'token' })).toBe(true);
    expect(isSuccessfulReturn({ success: 'false', accessToken: 'token' })).toBe(false);
    expect(isSuccessfulReturn({ success: 'true', accessToken: null })).toBe(false);
    expect(isSuccessfulReturn({ success: 'random', accessToken: 'token' })).toBe(false);
  });
});

describe('return handling', () => {
  test('looks up an xendit transaction among draft and pending ones', () => {
    expect(getReturnTransactionLookup('tx1')).toEqual({
      providerCode: 'xendit',
      reference: 'tx1',
      states: ['draft', 'pending'],
      limit: 1,
    });
  });

  // test_set_xendit_transactions_to_pending_on_return
  test('marks a draft transaction pending when the sync fails', () => {
    expect(
      planReturnHandling({
        transaction: { reference: 'tx1', state: 'draft' },
        accessTokenValid: true,
        synced: false,
      }),
    ).toEqual({ kind: 'mark-pending', reference: 'tx1' });
    expect(
      planReturnHandling({
        transaction: { reference: 'tx1', state: 'draft' },
        accessTokenValid: false,
        synced: false,
      }),
    ).toEqual({ kind: 'ignore' });
  });

  // test_return_syncs_status_from_provider_when_reference_known and
  // test_return_confirms_pending_token_payment_after_3ds_challenge
  test('does nothing when the status was synced or the transaction is pending', () => {
    expect(
      planReturnHandling({
        transaction: { reference: 'tx1', state: 'draft' },
        accessTokenValid: true,
        synced: true,
      }),
    ).toEqual({ kind: 'ignore' });
    expect(
      planReturnHandling({
        transaction: { reference: 'tx1', state: 'pending' },
        accessTokenValid: true,
        synced: false,
      }),
    ).toEqual({ kind: 'ignore' });
    expect(
      planReturnHandling({ transaction: null, accessTokenValid: true, synced: false }),
    ).toEqual({ kind: 'ignore' });
  });
});
