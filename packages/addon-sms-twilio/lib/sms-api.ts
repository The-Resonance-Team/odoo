// Pure ports of the Twilio SMS API client decisions.
// Source: odoo-old/addons/sms_twilio/tools/sms_api.py (pinned 67611077d3ee):
//   PROVIDER_TO_SMS_FAILURE_TYPE     :12-19 (on top of sms/tools/sms_api.py:37-41)
//   _sms_twilio_send_request         :21-40 (request values only)
//   _send_sms_batch                  :42-79 (response handling only)
//   _twilio_error_code_to_odoo_state :81-102
//   _get_sms_api_error_messages      :104-120
// The HTTP session, the credentials and the send loop stay in the caller.

/** The base provider map (sms/tools/sms_api.py:37-41) the Twilio map extends. */
const SMS_API_PROVIDER_TO_FAILURE_TYPE: Readonly<Record<string, string>> = {
  server_error: 'sms_server',
  sms_number_missing: 'sms_number_missing',
  wrong_number_format: 'sms_number_format',
};

/** `SmsApiTwilio.PROVIDER_TO_SMS_FAILURE_TYPE` (sms_api.py:12-19). */
export const TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE: Readonly<Record<string, string>> = {
  ...SMS_API_PROVIDER_TO_FAILURE_TYPE,
  twilio_acc_unverified: 'sms_acc',
  twilio_authentication: 'sms_credit',
  twilio_callback: 'twilio_callback',
  twilio_from_missing: 'twilio_from_missing',
  twilio_from_to: 'twilio_from_to',
  twilio_wrong_credentials: 'twilio_wrong_credentials',
};

/** `_get_sms_api_error_messages` (sms_api.py:104-120), English texts. */
export const TWILIO_SMS_ERROR_MESSAGES: Readonly<Record<string, string>> = {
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
};

/** `_get_sms_api_error_messages().get(failure_type)`, undefined when absent. */
export function getTwilioSmsErrorMessage(failureType: string): string | undefined {
  return Object.hasOwn(TWILIO_SMS_ERROR_MESSAGES, failureType)
    ? TWILIO_SMS_ERROR_MESSAGES[failureType]
    : undefined;
}

/** The Twilio Message resource fields the source reads. */
export interface TwilioMessageJson {
  readonly code?: string | number | null;
  readonly error_code?: string | number | null;
  readonly error?: unknown;
  readonly message?: string | null;
  readonly error_message?: string | null;
  readonly sid?: string | null;
}

/** A Twilio HTTP response reduced to what the decision needs. */
export interface TwilioSendResponse {
  readonly ok: boolean;
  readonly json: TwilioMessageJson;
}

/**
 * `_twilio_error_code_to_odoo_state` (sms_api.py:81-102): `code` then
 * `error_code`, mapped to the failure type; anything else is 'unknown'.
 */
export function mapTwilioErrorCodeToFailureType(
  errorCode: string | number | null | undefined,
): string {
  switch (errorCode) {
    case 21211:
    case 21614:
    case 21265:
      // number issues: See https://www.twilio.com/docs/errors/xxxxx
      return 'wrong_number_format';
    case 21604:
      // A "To" phone number is required
      return 'sms_number_missing';
    case 21266:
      return 'twilio_from_to';
    case 21603:
      return 'twilio_from_missing';
    case 21608:
      return 'twilio_acc_unverified';
    case 21609:
      // Twilio StatusCallback URL is incorrect
      return 'twilio_callback';
    case 20003:
      return 'twilio_wrong_credentials';
    default:
      return 'unknown';
  }
}

export interface TwilioSendRequestInput {
  /** The selected from number, null when the company has none. */
  readonly fromNumber: string | null;
  readonly toNumber: string;
  readonly body: string;
  readonly statusCallbackUrl: string;
}

/** The POST data of `_sms_twilio_send_request` (sms_api.py:25-30). */
export interface TwilioSendRequestData {
  readonly From: string;
  readonly To: string;
  readonly Body: string;
  readonly StatusCallback: string;
}

/** `_sms_twilio_send_request` (sms_api.py:25-30): the request values. */
export function buildTwilioSendRequestData(input: TwilioSendRequestInput): TwilioSendRequestData {
  return {
    From: input.fromNumber ?? '', // avoid 'False', to have a clear missing From error
    To: input.toNumber,
    Body: input.body,
    StatusCallback: input.statusCallbackUrl,
  };
}

/** The sms.sms write values planned from one Twilio response. */
export interface TwilioSendResultValues {
  readonly failureReason: string | null;
  readonly failureType: string | null;
  readonly state: string;
  readonly smsTwilioSid: string | null;
}

/** sms_api.py:57: the fallback when no response came back. */
export const TWILIO_UNKNOWN_SEND_FAILURE =
  'Unknown failure at sending, please contact Odoo support';

/**
 * `_send_sms_batch` per-message response handling (sms_api.py:50-78): no
 * response is a server_error with the fallback reason; a failed or errored
 * response stores the mapped failure type as state, with the response message,
 * the error message, or the failure type's message; a success is 'sent' with
 * the Twilio sid. Odoo False is null.
 */
export function planTwilioSendResult(response: TwilioSendResponse | null): TwilioSendResultValues {
  if (response === null) {
    return {
      failureReason: TWILIO_UNKNOWN_SEND_FAILURE,
      failureType: null,
      state: 'server_error',
      smsTwilioSid: null,
    };
  }
  const json = response.json;
  if (!response.ok || json.error) {
    const failureType = mapTwilioErrorCodeToFailureType(json.code || json.error_code);
    const errorMessage =
      json.message || json.error_message || getTwilioSmsErrorMessage(failureType) || null;
    return {
      failureReason: errorMessage,
      failureType,
      state: failureType,
      smsTwilioSid: null,
    };
  }
  return {
    failureReason: null,
    failureType: null,
    state: 'sent',
    smsTwilioSid: json.sid ?? null,
  };
}
