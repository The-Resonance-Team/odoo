import { describe, expect, test } from 'bun:test';

import {
  assertTwilioAccountSid,
  buildManageTwilioSmsAction,
  DEFAULT_SMS_PROVIDER,
  getSmsApiProviderForCompany,
  SMS_PROVIDER_SELECTION,
  TwilioAccountSidError,
  validateTwilioAccountSid,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/models/res_company.py:12-47.
// The account SID used by the Odoo tests is
// AC + <32-character test SID> (tests/common.py:129).

describe('sms_provider selection (:12-19)', () => {
  test('the selection labels and the iap default', () => {
    expect(SMS_PROVIDER_SELECTION).toEqual({
      iap: 'Send via Odoo',
      twilio: 'Send via Twilio',
    });
    expect(DEFAULT_SMS_PROVIDER).toBe('iap');
  });
});

describe('getSmsApiProviderForCompany (_get_sms_api_class, :24-28)', () => {
  test('a Twilio company uses the Twilio API', () => {
    expect(getSmsApiProviderForCompany('twilio')).toBe('twilio');
  });

  test('otherwise the base choice is kept', () => {
    // addon-sms getSmsApiProvider(): the IAP implementation.
    expect(getSmsApiProviderForCompany('iap')).toBe('iap');
  });
});

describe('validateTwilioAccountSid (_assert_twilio_sid, :30-36)', () => {
  const prefix = 'AC';
  const valid = `${prefix}12345678987654321234567898765432`;

  test('a 34 character AC + 32 alphanumeric SID is valid', () => {
    expect(valid).toHaveLength(34);
    expect(validateTwilioAccountSid(valid)).toBeNull();
    expect(() => assertTwilioAccountSid(valid)).not.toThrow();
  });

  test('missing, short or non-AC SIDs fail the first check', () => {
    const message = "Invalid Twilio Account SID: must start with 'AC' and be 34 characters long.";
    for (const sid of [null, undefined, '', 'AC123', `XX${valid.slice(2)}`]) {
      const error = validateTwilioAccountSid(sid);
      expect(error).toBeInstanceOf(TwilioAccountSidError);
      expect(error?.code).toBe('length');
      expect(error?.message).toBe(message);
    }
  });

  test('a non alphanumeric suffix fails the second check', () => {
    const sid = `AC${'-'.repeat(32)}`;
    const error = validateTwilioAccountSid(sid);
    expect(error?.code).toBe('characters');
    expect(error?.message).toBe(
      "Invalid Twilio Account SID: must only contain alphanumeric characters after 'AC'.",
    );
    expect(() => assertTwilioAccountSid(sid)).toThrow(TwilioAccountSidError);
  });
});

describe('buildManageTwilioSmsAction (_action_open_sms_twilio_account_manage, :38-47)', () => {
  test('the manage wizard window action', () => {
    expect(buildManageTwilioSmsAction({ active_id: 7 })).toEqual({
      type: 'ir.actions.act_window',
      name: 'Manage Twilio SMS',
      res_model: 'sms.twilio.account.manage',
      res_id: false,
      context: { active_id: 7 },
      views: [[false, 'form']],
      view_mode: 'form',
      target: 'new',
    });
  });

  test('no context defaults to an empty one', () => {
    expect(buildManageTwilioSmsAction().context).toEqual({});
  });
});
