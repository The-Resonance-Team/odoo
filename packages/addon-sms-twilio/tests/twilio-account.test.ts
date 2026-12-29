import { describe, expect, test } from 'bun:test';

import {
  assertTestSmsNumber,
  buildCloseWindowAction,
  buildDisplayNotification,
  planTestSmsNotification,
  planTwilioNumberImport,
  planTwilioReload,
  TEST_SMS_NUMBER_REQUIRED,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/wizard/sms_twilio_account_manage.py
// :23-114. Odoo test cases: tests/test_twilio_account_manage.py
// test_manage_action_reload_numbers (:17-29) and test_manage_action_send_test
// (:32-58), test_manage_action_send_test_from_number (:60-84).

describe('planTwilioReload (action_reload_numbers response, :26-45)', () => {
  test('a request error notifies and returns nothing to import', () => {
    expect(planTwilioReload(null)).toEqual({
      kind: 'notification',
      notification: {
        type: 'ir.actions.client',
        tag: 'display_notification',
        params: {
          title: 'Twilio SMS',
          message: 'An error occurred while fetching the numbers.',
          type: 'danger',
          sticky: false,
        },
      },
    });
  });

  test('a non-ok response notifies with the Twilio message', () => {
    const plan = planTwilioReload({ ok: false, json: { message: 'Bad SID' } });
    expect(plan.kind).toBe('notification');
    if (plan.kind === 'notification') {
      expect(plan.notification.params.message).toBe('Error: Bad SID');
      expect(plan.notification.params.type).toBe('danger');
    }
  });

  test('a successful response yields the incoming phone numbers', () => {
    expect(
      planTwilioReload({
        ok: true,
        json: {
          incoming_phone_numbers: [
            { phone_number: '+32455998877' },
            { phone_number: '+32455665544' },
            { phone_number: null },
          ],
        },
      }),
    ).toEqual({ kind: 'import', phoneNumbers: ['+32455998877', '+32455665544'] });
  });

  test('an empty response imports nothing', () => {
    expect(planTwilioReload({ ok: true, json: {} })).toEqual({ kind: 'import', phoneNumbers: [] });
  });
});

describe('planTwilioNumberImport (action_reload_numbers loop, :47-62)', () => {
  const phoneProvider = {
    parse: (number: string) => number,
    format: (number: string) => number,
    possibleReason: () => 'possible' as const,
    isValid: () => true,
    countryCode: (number: string) => (number.startsWith('+32') ? 32 : 1),
    regionCode: (number: string) =>
      number.startsWith('+32') ? 'BE' : number.startsWith('+1') ? 'US' : '',
    nationalNumber: (number: string) => number,
  };

  test('unlinks all current numbers and creates the incoming ones with their country code', () => {
    expect(planTwilioNumberImport(['+32455998877', '+15056998877'], phoneProvider)).toEqual({
      unlinkAll: true,
      toCreate: [
        { number: '+32455998877', countryCode: 'BE' },
        { number: '+15056998877', countryCode: 'US' },
      ],
    });
  });

  test('a duplicate inside the response is skipped, as the search after the unlink does', () => {
    expect(planTwilioNumberImport(['+32455998877', '+32455998877'], phoneProvider)).toEqual({
      unlinkAll: true,
      toCreate: [{ number: '+32455998877', countryCode: 'BE' }],
    });
  });

  test('the same number with another country code is kept', () => {
    let call = 0;
    const alternating = { ...phoneProvider, regionCode: () => (call++ === 0 ? 'BE' : 'NL') };
    expect(
      planTwilioNumberImport(['+32455998877', '+32455998877'], alternating).toCreate,
    ).toHaveLength(2);
  });

  test('an unparseable number gets an empty country code', () => {
    const throwing = {
      ...phoneProvider,
      parse: () => {
        throw new Error('bad number');
      },
    };
    expect(planTwilioNumberImport(['nope'], throwing)).toEqual({
      unlinkAll: true,
      toCreate: [{ number: 'nope', countryCode: '' }],
    });
  });

  test('no incoming numbers plans no create', () => {
    expect(planTwilioNumberImport([], phoneProvider)).toEqual({ unlinkAll: true, toCreate: [] });
  });
});
describe('assertTestSmsNumber (action_send_test, :75-76)', () => {
  test('the test number is required', () => {
    expect(() => assertTestSmsNumber(null)).toThrow(TEST_SMS_NUMBER_REQUIRED);
    expect(() => assertTestSmsNumber('')).toThrow(TEST_SMS_NUMBER_REQUIRED);
    expect(() => assertTestSmsNumber('+32455001122')).not.toThrow();
  });
});

describe('planTestSmsNotification (action_send_test notification, :85-100)', () => {
  test('a success names the sending number', () => {
    // Odoo test expected 'The SMS has been sent from +32455998877 (Belgium)'.
    expect(
      planTestSmsNotification({
        failureType: null,
        fromNumberDisplayName: '+32455998877 (Belgium)',
      }),
    ).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        title: 'Twilio SMS',
        message: 'The SMS has been sent from +32455998877 (Belgium)',
        type: 'success',
        sticky: false,
      },
    });
  });

  test('a known failure prints the label and the Twilio reason', () => {
    // Odoo test expected 'Wrong Number Format: Wrong Number Format' for
    // sms_number_format: no Twilio message exists for the mapped type.
    expect(
      planTestSmsNotification({
        failureType: 'sms_number_format',
        fromNumberDisplayName: 'x',
        failureTypeLabel: 'Wrong Number Format',
      }).params,
    ).toMatchObject({
      message: 'Wrong Number Format: Wrong Number Format',
      type: 'danger',
    });
    expect(
      planTestSmsNotification({
        failureType: 'twilio_callback',
        fromNumberDisplayName: 'x',
        failureTypeLabel: 'Incorrect callback URL',
      }).params.message,
    ).toBe('Incorrect callback URL: Twilio StatusCallback URL is incorrect');
  });

  test('without a resolved label the raw failure type is used', () => {
    expect(
      planTestSmsNotification({ failureType: 'twilio_callback', fromNumberDisplayName: 'x' }).params
        .message,
    ).toBe('twilio_callback: Twilio StatusCallback URL is incorrect');
  });

  test('an unknown failure prints the raw type', () => {
    expect(
      planTestSmsNotification({ failureType: 'unknown', fromNumberDisplayName: 'x' }).params
        .message,
    ).toBe('Error: unknown');
  });
});

describe('notification and close actions (:102-114)', () => {
  test('_display_notification defaults the title', () => {
    expect(buildDisplayNotification('success', 'Done')).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: { title: 'Twilio SMS', message: 'Done', type: 'success', sticky: false },
    });
  });

  test('action_save closes the window', () => {
    expect(buildCloseWindowAction()).toEqual({ type: 'ir.actions.act_window_close' });
  });
});
