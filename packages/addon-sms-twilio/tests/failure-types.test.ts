import { describe, expect, test } from 'bun:test';

import {
  getTwilioFailureMessage,
  TWILIO_FAILURE_MESSAGES,
  TWILIO_FAILURE_TYPE_SELECTION,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/models/mail_notification.py:7-15,
// models/sms_sms.py:11-19 and static/src/core/notification_model.js:6-23.

describe('TWILIO_FAILURE_TYPE_SELECTION (mail_notification.py:7-15, sms_sms.py:11-19)', () => {
  test('the five added selection entries', () => {
    expect(TWILIO_FAILURE_TYPE_SELECTION).toEqual({
      twilio_authentication: 'Authentication Error"',
      twilio_callback: 'Incorrect callback URL',
      twilio_from_missing: 'Missing From Number',
      twilio_from_to: 'From / To identic',
      twilio_wrong_credentials: 'Twilio Wrong Credentials',
    });
  });
});

describe('failureMessage (notification_model.js:6-23)', () => {
  test('the JS messages, without the Python label typo', () => {
    expect(TWILIO_FAILURE_MESSAGES).toEqual({
      twilio_authentication: 'Authentication Error',
      twilio_callback: 'Incorrect callback URL',
      twilio_from_missing: 'Missing From Number',
      twilio_from_to: 'From / To identic',
      twilio_wrong_credentials: 'Twilio Wrong Credentials',
    });
    expect(getTwilioFailureMessage('twilio_authentication')).toBe('Authentication Error');
  });

  test('anything else falls through to the patched model', () => {
    expect(getTwilioFailureMessage('sms_number_missing')).toBeUndefined();
    expect(getTwilioFailureMessage('constructor')).toBeUndefined();
  });
});
