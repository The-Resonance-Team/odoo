import { describe, expect, test } from 'bun:test';

import {
  BOUNCE_DELIVERY_ERRORS,
  computeSmsTrackerIds,
  DELIVERY_ERRORS,
  IAP_TO_SMS_STATE_SUCCESS,
  planSmsStateUpdate,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_sms.py:23-39, :90-96,
// :98-105 and :232-236. Odoo test cases: odoo-old/addons/test_mail_sms/tests/
// test_sms_management.py test_sms_set_cancel/error/outgoing (:91-145) and
// odoo-old/addons/test_mail_sms/tests/test_sms_sms.py (:51-127, including test_sms_send_delete_none 94-106 for pending) for the states.

describe('IAP_TO_SMS_STATE_SUCCESS (:23-31)', () => {
  test('maps the send success states', () => {
    expect(IAP_TO_SMS_STATE_SUCCESS.processing).toBe('process');
    expect(IAP_TO_SMS_STATE_SUCCESS.success).toBe('pending');
  });

  test('maps the webhook states sent and delivered', () => {
    // Not returned by the send call, received through webhook events.
    expect(IAP_TO_SMS_STATE_SUCCESS.sent).toBe('pending');
    expect(IAP_TO_SMS_STATE_SUCCESS.delivered).toBe('sent');
  });

  test('a failure state has no success mapping', () => {
    expect(IAP_TO_SMS_STATE_SUCCESS.wrong_number_format).toBeUndefined();
    expect(IAP_TO_SMS_STATE_SUCCESS.insufficient_credit).toBeUndefined();
  });
});

describe('BOUNCE_DELIVERY_ERRORS and DELIVERY_ERRORS (:33-39)', () => {
  test('the bounce errors are delivery errors', () => {
    expect([...BOUNCE_DELIVERY_ERRORS].sort()).toEqual([
      'sms_invalid_destination',
      'sms_not_allowed',
      'sms_rejected',
    ]);
    for (const failureType of BOUNCE_DELIVERY_ERRORS) {
      expect(DELIVERY_ERRORS.has(failureType)).toBe(true);
    }
  });

  test('the plain delivery errors are included', () => {
    expect(DELIVERY_ERRORS.has('sms_expired')).toBe(true);
    expect(DELIVERY_ERRORS.has('sms_not_delivered')).toBe(true);
    expect(DELIVERY_ERRORS.has('sms_credit')).toBe(false);
  });
});

describe('computeSmsTrackerIds (_compute_sms_tracker_id, :90-96)', () => {
  test('assigns the tracker matching the sms uuid', () => {
    const result = computeSmsTrackerIds(
      [
        { id: 1n, uuid: 'a' },
        { id: 2n, uuid: 'b' },
      ],
      [
        { id: 10n, smsUuid: 'a' },
        { id: 20n, smsUuid: 'b' },
      ],
    );
    expect(result).toEqual(
      new Map([
        [1n, 10n],
        [2n, 20n],
      ]),
    );
  });

  test('an sms without a matching tracker or without uuid stays empty', () => {
    const result = computeSmsTrackerIds(
      [{ id: 1n, uuid: 'missing' }, { id: 2n, uuid: null }, { id: 3n }],
      [{ id: 10n, smsUuid: 'a' }],
    );
    expect(result).toEqual(
      new Map([
        [1n, null],
        [2n, null],
        [3n, null],
      ]),
    );
  });

  test('a duplicated tracker uuid keeps the last tracker, as the dict does', () => {
    const result = computeSmsTrackerIds(
      [{ id: 1n, uuid: 'a' }],
      [
        { id: 10n, smsUuid: 'a' },
        { id: 20n, smsUuid: 'a' },
      ],
    );
    expect(result.get(1n)).toBe(20n);
  });
});

describe('planSmsStateUpdate (action_set_*, :98-105, :232-236)', () => {
  test('action_set_canceled writes the state with no failure type', () => {
    expect(planSmsStateUpdate('canceled')).toEqual({
      write: { state: 'canceled', failureType: null },
      tracker: { smsState: 'canceled', failureType: null },
    });
  });

  test('action_set_error forwards the failure type to the tracker', () => {
    expect(planSmsStateUpdate('error', 'sms_server')).toEqual({
      write: { state: 'error', failureType: 'sms_server' },
      tracker: { smsState: 'error', failureType: 'sms_server' },
    });
  });

  test('action_set_outgoing clears the failure type', () => {
    expect(planSmsStateUpdate('outgoing', null)).toEqual({
      write: { state: 'outgoing', failureType: null },
      tracker: { smsState: 'outgoing', failureType: null },
    });
  });
});
