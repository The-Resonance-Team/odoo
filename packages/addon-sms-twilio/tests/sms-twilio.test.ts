import { describe, expect, test } from 'bun:test';

import {
  buildTwilioStatusCallbackUrl,
  generateTwilioSmsCallbackSignature,
  selectTwilioFromNumber,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/tools/sms_twilio.py:10-42.
// Odoo test cases: odoo-old/addons/sms_twilio/tests/test_twilio_account_manage.py
// test_manage_action_send_test_from_number (:60-84) for the from-number choice,
// and the controller tests (:75-91) which sign their callbacks with this helper.

const numbers = [
  { number: '+32455998877', countryCode: 'BE' },
  { number: '+15056998877', countryCode: 'US' },
];

describe('selectTwilioFromNumber (get_twilio_from_number, :10-21)', () => {
  test('picks the number of the destination country', () => {
    expect(selectTwilioFromNumber(numbers, 'BE')?.number).toBe('+32455998877');
    expect(selectTwilioFromNumber(numbers, 'US')?.number).toBe('+15056998877');
  });

  test('a matching number wins over its position', () => {
    // sorted(key=country match, reverse=True) puts every match first.
    expect(selectTwilioFromNumber([numbers[1], numbers[0]], 'BE')?.number).toBe('+32455998877');
  });

  test('no match takes the first number', () => {
    // Odoo test: +917891273899 matches nothing, the first (Belgium) is used.
    expect(selectTwilioFromNumber(numbers, 'IN')?.number).toBe('+32455998877');
  });

  test('no numbers, no country code or an empty record keeps the first record', () => {
    expect(selectTwilioFromNumber([], 'BE')).toBeNull();
    expect(selectTwilioFromNumber(numbers, null)?.number).toBe('+32455998877');
    expect(selectTwilioFromNumber(numbers, '')?.number).toBe('+32455998877');
  });
});

describe('buildTwilioStatusCallbackUrl (get_twilio_status_callback_url, :24-26)', () => {
  const uuid = 'a'.repeat(32);

  test('joins the company base URL and the status route', () => {
    expect(buildTwilioStatusCallbackUrl('http://localhost:8069', uuid)).toBe(
      `http://localhost:8069/sms_twilio/status/${uuid}`,
    );
  });

  test('keeps exactly one slash', () => {
    expect(buildTwilioStatusCallbackUrl('http://localhost:8069/', uuid)).toBe(
      `http://localhost:8069/sms_twilio/status/${uuid}`,
    );
    expect(buildTwilioStatusCallbackUrl('', uuid)).toBe(`/sms_twilio/status/${uuid}`);
  });
});

describe('generateTwilioSmsCallbackSignature (:29-42)', () => {
  const authToken = 'grimgorironhide';
  const uuid = 'a'.repeat(32);
  const callbackUrl = buildTwilioStatusCallbackUrl('http://localhost:8069', uuid);
  const callbackParams = {
    SmsStatus: 'delivered',
    From: '+12212341234',
    To: '+32486321321',
    MessageSid: 'SMfake',
  };
  // Independently computed with Python: base64(hmac_sha1(token, url + sorted_params)).
  const expected = 'wUP5kCSxLMYQFGmTPcZiz1zSNUU=';

  test('HMAC-SHA1 of the url plus sorted key/value pairs, base64 encoded', () => {
    expect(generateTwilioSmsCallbackSignature(authToken, callbackUrl, callbackParams)).toBe(
      expected,
    );
  });

  test('the parameter insertion order does not matter', () => {
    const reordered = {
      To: '+32486321321',
      MessageSid: 'SMfake',
      SmsStatus: 'delivered',
      From: '+12212341234',
    };
    expect(generateTwilioSmsCallbackSignature(authToken, callbackUrl, reordered)).toBe(expected);
  });

  test('numbers are stringified like the Python f-string', () => {
    expect(generateTwilioSmsCallbackSignature(authToken, callbackUrl, { ErrorCode: 30005 })).toBe(
      generateTwilioSmsCallbackSignature(authToken, callbackUrl, { ErrorCode: '30005' }),
    );
  });

  test('the auth token is the key', () => {
    expect(generateTwilioSmsCallbackSignature('other', callbackUrl, callbackParams)).not.toBe(
      expected,
    );
  });
});
