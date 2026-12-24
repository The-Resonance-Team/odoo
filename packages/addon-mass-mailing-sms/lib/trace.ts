// Pure ports of Odoo 20 mass_mailing_sms mailing.trace decisions.
// Source: addons/mass_mailing_sms/models/mailing_trace.py

export const SMS_TRACE_CODE_SIZE = 3;

export const SMS_TRACE_TYPE = 'sms';

/** failure_type selection additions for sms (mailing_trace.py:29-53). */
export const SMS_FAILURE_TYPE_SELECTION = [
  ['sms_number_missing', 'Missing Number'],
  ['sms_number_format', 'Wrong Number Format'],
  ['sms_credit', 'Insufficient Credit'],
  ['sms_country_not_supported', 'Country Not Supported'],
  ['sms_registration_needed', 'Country-specific Registration Required'],
  ['sms_database_non_active', 'Database non active'],
  ['sms_server', 'Server Error'],
  ['sms_acc', 'Unregistered Account'],
  ['sms_blacklist', 'Blacklisted'],
  ['sms_duplicate', 'Duplicate'],
  ['sms_optout', 'Opted Out'],
  ['sms_expired', 'Expired'],
  ['sms_invalid_destination', 'Invalid Destination'],
  ['sms_not_allowed', 'Not Allowed'],
  ['sms_not_delivered', 'Not Delivered'],
  ['sms_rejected', 'Rejected'],
  ['twilio_authentication', 'Authentication Error"'],
  ['twilio_callback', 'Incorrect callback URL'],
  ['twilio_from_missing', 'Missing From Number'],
  ['twilio_from_to', 'From / To identic'],
] as const;

export type SmsFailureType = (typeof SMS_FAILURE_TYPE_SELECTION)[number][0];

const SMS_TRACE_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * `_get_random_code` (mailing_trace.py:74-78): a random code of CODE_SIZE
 * characters from ascii letters + digits. `pick` returns an index in
 * [0, alphabet.length) like random.choice.
 */
export function randomSmsTraceCode(
  pick: (maxExclusive: number) => number = (max) => Math.floor(Math.random() * max),
  size: number = SMS_TRACE_CODE_SIZE,
  alphabet: string = SMS_TRACE_ALPHABET,
): string {
  let code = '';
  for (let i = 0; i < size; i += 1) {
    code += alphabet[pick(alphabet.length)];
  }
  return code;
}

/** `create` (mailing_trace.py:67-72): SMS traces get a random code when missing. */
export function ensureSmsTraceCode<T extends { traceType?: string; smsCode?: string | null }>(
  values: T,
  pick?: (maxExclusive: number) => number,
): Omit<T, 'smsCode'> & { smsCode?: string | null } {
  if (values.traceType === SMS_TRACE_TYPE && !values.smsCode) {
    return { ...values, smsCode: randomSmsTraceCode(pick) };
  }
  return values;
}
