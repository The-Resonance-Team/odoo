import { describe, expect, test } from 'bun:test';

import { planProviderErrorUpdate } from '@odoo/addon-sms';

import {
  isValidSmsUuid,
  isValidTwilioSignature,
  mapTwilioStatusToSmsState,
  resolveTwilioFailureType,
  TWILIO_CODE_TO_FAILURE_TYPE,
  TWILIO_TO_SMS_STATE,
  TWILIO_TO_SMS_STATE_ERRORS,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/controllers/controllers.py:9-86.
// Odoo test cases: odoo-old/addons/sms_twilio/tests/test_sms_twilio_controller.py
// test_sms_twilio_controller_status (:18-91) and ..._signature (:95-119).

describe('Twilio webhook maps (controllers.py:9-37)', () => {
  test('the delivery error codes', () => {
    expect(TWILIO_CODE_TO_FAILURE_TYPE).toEqual({
      '30002': 'expired',
      '30003': 'invalid_destination',
      '30004': 'rejected',
      '30005': 'invalid_destination',
      '30006': 'not_allowed',
      '30007': 'rejected',
      '30008': 'not_delivered',
    });
  });

  test('the error statuses', () => {
    expect(TWILIO_TO_SMS_STATE_ERRORS).toEqual({ failed: 'error', undelivered: 'error' });
  });

  test('the message statuses', () => {
    expect(TWILIO_TO_SMS_STATE).toEqual({
      queued: 'outgoing',
      sending: 'process',
      sent: 'pending',
      delivered: 'sent',
      receiving: 'process',
      received: 'pending',
      accepted: 'outgoing',
      scheduled: 'outgoing',
      canceled: 'canceled',
      failed: 'error',
      undelivered: 'error',
    });
  });
});

describe('update_sms_status validation (controllers.py:46-54)', () => {
  test('the sms uuid is 32 lowercase hex characters', () => {
    expect(isValidSmsUuid('a'.repeat(32))).toBe(true);
    expect(isValidSmsUuid('0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isValidSmsUuid('A'.repeat(32))).toBe(false);
    expect(isValidSmsUuid('a'.repeat(31))).toBe(false);
    expect(isValidSmsUuid('a'.repeat(33))).toBe(false);
    expect(isValidSmsUuid(`${'a'.repeat(31)}-`)).toBe(false);
  });

  test('only known Twilio statuses are accepted', () => {
    expect(mapTwilioStatusToSmsState('delivered')).toBe('sent');
    expect(mapTwilioStatusToSmsState('failed')).toBe('error');
    expect(mapTwilioStatusToSmsState('myfakestatus')).toBeNull();
    expect(mapTwilioStatusToSmsState('constructor')).toBeNull();
  });
});

describe('update_sms_status failure type (controllers.py:67-74)', () => {
  test('a mapped ErrorCode wins', () => {
    expect(resolveTwilioFailureType('undelivered', '30005')).toBe('invalid_destination');
    expect(resolveTwilioFailureType('undelivered', 30005)).toBe('invalid_destination');
    expect(resolveTwilioFailureType('failed', '30007')).toBe('rejected');
  });

  test('failed without a mapped code has no failure type', () => {
    expect(resolveTwilioFailureType('failed', '12345')).toBeNull();
    expect(resolveTwilioFailureType('failed', null)).toBeNull();
  });

  test('other error statuses default to not_delivered', () => {
    expect(resolveTwilioFailureType('undelivered', '12345')).toBe('not_delivered');
    expect(resolveTwilioFailureType('undelivered', null)).toBe('not_delivered');
  });

  test('the Odoo controller expectations through the sms tracker plan', () => {
    // test_sms_twilio_controller_status: undelivered + 30005 ->
    // failure_type sms_invalid_destination, notification_status bounce.
    const update = planProviderErrorUpdate(resolveTwilioFailureType('undelivered', '30005') ?? '');
    expect(update).toMatchObject({
      failureType: 'sms_invalid_destination',
      notificationStatus: 'bounce',
      failureReason: null,
    });
    // ErrorMessage is forwarded as the reason.
    expect(
      planProviderErrorUpdate(
        resolveTwilioFailureType('undelivered', '30005') ?? '',
        'Unknown destination handset',
      ).failureReason,
    ).toBe('Unknown destination handset');
  });
});

describe('_validate_twilio_signature comparison (controllers.py:78-86)', () => {
  test('equal signatures are valid', () => {
    expect(isValidTwilioSignature('abc', 'abc')).toBe(true);
    expect(isValidTwilioSignature('', '')).toBe(true);
  });

  test('a wrong or truncated signature is invalid', () => {
    expect(isValidTwilioSignature('abc', 'WrongSignature')).toBe(false);
    expect(isValidTwilioSignature('abc', 'ab')).toBe(false);
  });
});
