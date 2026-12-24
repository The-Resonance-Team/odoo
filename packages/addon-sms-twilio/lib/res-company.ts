// Pure ports of the res.company SMS provider decisions.
// Source: odoo-old/addons/sms_twilio/models/res_company.py (pinned 67611077d3ee):
//   sms_provider selection and default :12-19
//   _get_sms_api_class                :24-28
//   _assert_twilio_sid               :30-36
//   _action_open_sms_twilio_account_manage :38-47
// Field storage, groups and the action context stay in the caller.

import { getSmsApiProvider, type SmsApiProvider } from '@odoo/addon-sms';

import { buildWindowAction, type WindowAction } from './actions';

/** The `sms_provider` values of res.company (res_company.py:12-19). */
export type SmsProvider = 'iap' | 'twilio';

/** The selection labels in declaration order. */
export const SMS_PROVIDER_SELECTION: Readonly<Record<SmsProvider, string>> = {
  iap: 'Send via Odoo',
  twilio: 'Send via Twilio',
};

/** res_company.py:18: the default provider. */
export const DEFAULT_SMS_PROVIDER: SmsProvider = 'iap';

/** The SMS API implementation the company chooses. */
export type SmsApiClass = SmsApiProvider | 'twilio';

/**
 * `_get_sms_api_class` (res_company.py:24-28): Twilio for a Twilio company,
 * otherwise the base choice (the IAP implementation, addon-sms).
 */
export function getSmsApiProviderForCompany(smsProvider: SmsProvider): SmsApiClass {
  return smsProvider === 'twilio' ? 'twilio' : getSmsApiProvider();
}

export type TwilioAccountSidErrorCode = 'length' | 'characters';

/** The `UserError` of `_assert_twilio_sid`, as a typed error with the English text. */
export class TwilioAccountSidError extends Error {
  readonly code: TwilioAccountSidErrorCode;

  constructor(code: TwilioAccountSidErrorCode, message: string) {
    super(message);
    this.name = 'TwilioAccountSidError';
    this.code = code;
  }
}

/**
 * `_assert_twilio_sid` (res_company.py:30-36): the SID must be 34 characters,
 * start with 'AC', and have 32 alphanumeric characters after the prefix. The
 * first failing check wins, as in the source.
 */
export function validateTwilioAccountSid(
  accountSid: string | null | undefined,
): TwilioAccountSidError | null {
  if (!accountSid || accountSid.length !== 34 || !accountSid.startsWith('AC')) {
    return new TwilioAccountSidError(
      'length',
      "Invalid Twilio Account SID: must start with 'AC' and be 34 characters long.",
    );
  }
  if (!/^[A-Za-z0-9]{32}$/.test(accountSid.slice(2))) {
    return new TwilioAccountSidError(
      'characters',
      "Invalid Twilio Account SID: must only contain alphanumeric characters after 'AC'.",
    );
  }
  return null;
}

/** `_assert_twilio_sid` (res_company.py:30-36), throwing like the source. */
export function assertTwilioAccountSid(accountSid: string | null | undefined): void {
  const error = validateTwilioAccountSid(accountSid);
  if (error) {
    throw error;
  }
}

/** `_action_open_sms_twilio_account_manage` (res_company.py:38-47). */
export function buildManageTwilioSmsAction(
  context: Readonly<Record<string, unknown>> = {},
): WindowAction {
  return buildWindowAction({
    name: 'Manage Twilio SMS',
    resModel: 'sms.twilio.account.manage',
    context,
  });
}
