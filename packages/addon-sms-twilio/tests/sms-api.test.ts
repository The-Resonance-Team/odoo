import { describe, expect, test } from 'bun:test';

import {
  buildTwilioSendRequestData,
  getTwilioSmsErrorMessage,
  mapTwilioErrorCodeToFailureType,
  planTwilioSendResult,
  TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE,
  TWILIO_SMS_ERROR_MESSAGES,
  TWILIO_UNKNOWN_SEND_FAILURE,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/tools/sms_api.py:12-120 and
// sms/tools/sms_api.py:37-41. Odoo test cases:
// tests/test_sms_twilio.py test_send_sms_composer_number (:18-42) and
// test_send_sms_composer_partner (:44-84), which assert the failure types and
// reasons after the SMS_CODE_TO_FAILURE_TYPE mapping.

describe('TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE (sms_api.py:12-19)', () => {
  test('extends the base map', () => {
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE).toMatchObject({
      server_error: 'sms_server',
      sms_number_missing: 'sms_number_missing',
      wrong_number_format: 'sms_number_format',
    });
  });

  test('the Twilio entries', () => {
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE).toMatchObject({
      twilio_acc_unverified: 'sms_acc',
      // The source maps authentication to the credit failure type.
      twilio_authentication: 'sms_credit',
      twilio_callback: 'twilio_callback',
      twilio_from_missing: 'twilio_from_missing',
      twilio_from_to: 'twilio_from_to',
      twilio_wrong_credentials: 'twilio_wrong_credentials',
    });
  });
});

describe('mapTwilioErrorCodeToFailureType (_twilio_error_code_to_odoo_state, :81-102)', () => {
  test.each([
    [21211, 'wrong_number_format'],
    [21614, 'wrong_number_format'],
    [21265, 'wrong_number_format'],
    [21604, 'sms_number_missing'],
    [21266, 'twilio_from_to'],
    [21603, 'twilio_from_missing'],
    [21608, 'twilio_acc_unverified'],
    [21609, 'twilio_callback'],
    [20003, 'twilio_wrong_credentials'],
    [12345, 'unknown'],
    [null, 'unknown'],
    [undefined, 'unknown'],
  ])('%p maps to %p', (code, expected) => {
    expect(mapTwilioErrorCodeToFailureType(code)).toBe(expected);
  });

  test('a string code does not equal the numeric tuple, as in Python', () => {
    expect(mapTwilioErrorCodeToFailureType('21211')).toBe('unknown');
  });

  test('the Odoo test expectations after the provider map', () => {
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE[mapTwilioErrorCodeToFailureType(21211)]).toBe(
      'sms_number_format',
    );
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE[mapTwilioErrorCodeToFailureType(21609)]).toBe(
      'twilio_callback',
    );
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE[mapTwilioErrorCodeToFailureType(21608)]).toBe(
      'sms_acc',
    );
    expect(TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE[mapTwilioErrorCodeToFailureType(21604)]).toBe(
      'sms_number_missing',
    );
  });
});

describe('TWILIO_SMS_ERROR_MESSAGES (_get_sms_api_error_messages, :104-120)', () => {
  test('the Twilio messages', () => {
    expect(TWILIO_SMS_ERROR_MESSAGES).toEqual({
      sms_acc: 'Trial Account Limitation',
      sms_number_missing: "A 'To' phone number is required",
      twilio_acc_unverified: 'Unverified recipient on Trial Account',
      twilio_authentication: 'Twilio Authentication Error',
      twilio_callback: 'Twilio StatusCallback URL is incorrect',
      twilio_from_missing: "A 'From' number is required to send a message",
      twilio_from_to: "'To' and 'From' numbers cannot be the same",
      wrong_number_format: "The number you're trying to reach is not correctly formatted",
      twilio_wrong_credentials: 'Recheck your credentials',
      unknown: 'Unknown error, please contact Odoo support',
    });
  });

  test('sms_credit is mapped but has no message, and prototype keys are absent', () => {
    expect(getTwilioSmsErrorMessage('sms_credit')).toBeUndefined();
    expect(getTwilioSmsErrorMessage('constructor')).toBeUndefined();
  });
});

describe('buildTwilioSendRequestData (_sms_twilio_send_request, :25-30)', () => {
  test('the POST values', () => {
    expect(
      buildTwilioSendRequestData({
        fromNumber: '+32455998877',
        toNumber: '+32455001122',
        body: 'Hello',
        statusCallbackUrl: 'http://localhost:8069/sms_twilio/status/abc',
      }),
    ).toEqual({
      From: '+32455998877',
      To: '+32455001122',
      Body: 'Hello',
      StatusCallback: 'http://localhost:8069/sms_twilio/status/abc',
    });
  });

  test('a missing from number is an empty string, not False', () => {
    expect(
      buildTwilioSendRequestData({
        fromNumber: null,
        toNumber: '+32455001122',
        body: '',
        statusCallbackUrl: 'u',
      }).From,
    ).toBe('');
  });
});

describe('planTwilioSendResult (_send_sms_batch response handling, :50-78)', () => {
  test('no response keeps the server_error fallback', () => {
    expect(planTwilioSendResult(null)).toEqual({
      failureReason: TWILIO_UNKNOWN_SEND_FAILURE,
      failureType: null,
      state: 'server_error',
      smsTwilioSid: null,
    });
  });

  test('a successful response stores the Twilio sid', () => {
    expect(planTwilioSendResult({ ok: true, json: { sid: 'SMfake' } })).toEqual({
      failureReason: null,
      failureType: null,
      state: 'sent',
      smsTwilioSid: 'SMfake',
    });
  });

  test('a failed response stores the mapped failure type as state and its message', () => {
    expect(
      planTwilioSendResult({ ok: false, json: { code: 21609, message: 'Bad callback' } }),
    ).toEqual({
      failureReason: 'Bad callback',
      failureType: 'twilio_callback',
      state: 'twilio_callback',
      smsTwilioSid: null,
    });
  });

  test('the failure type message is the last reason fallback', () => {
    expect(planTwilioSendResult({ ok: false, json: { code: 21211 } })).toEqual({
      failureReason: "The number you're trying to reach is not correctly formatted",
      failureType: 'wrong_number_format',
      state: 'wrong_number_format',
      smsTwilioSid: null,
    });
  });

  test('error_message is used before the failure type message', () => {
    expect(
      planTwilioSendResult({ ok: false, json: { error_code: 21609, error_message: 'From Twilio' } })
        .failureReason,
    ).toBe('From Twilio');
  });

  test('an error payload on an ok response is still a failure, code falls back to error_code', () => {
    expect(planTwilioSendResult({ ok: true, json: { error: 'boom', error_code: 20003 } })).toEqual({
      failureReason: 'Recheck your credentials',
      failureType: 'twilio_wrong_credentials',
      state: 'twilio_wrong_credentials',
      smsTwilioSid: null,
    });
  });

  test('an unknown code falls back to the unknown message', () => {
    expect(planTwilioSendResult({ ok: false, json: { code: 1 } })).toEqual({
      failureReason: 'Unknown error, please contact Odoo support',
      failureType: 'unknown',
      state: 'unknown',
      smsTwilioSid: null,
    });
  });
});
