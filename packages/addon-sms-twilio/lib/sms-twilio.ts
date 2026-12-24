// Pure ports of the Twilio SMS helpers.
// Source: odoo-old/addons/sms_twilio/tools/sms_twilio.py (pinned 67611077d3ee):
//   get_twilio_from_number                 :10-21
//   get_twilio_status_callback_url         :24-26
//   generate_twilio_sms_callback_signature :29-42
// Company records, the phone country lookup and the HTTP layer stay in the caller.

import { createHmac } from 'node:crypto';

/** The sms.twilio.number values the from-number selection reads. */
export interface TwilioNumberRef {
  readonly number: string | null;
  /** sms.twilio.number.country_id.code. */
  readonly countryCode: string | null;
}

/**
 * get_twilio_from_number (:10-21): the Twilio number matching the destination
 * country, else the first number. `numbers` is the company's numbers in
 * sequence, id order. An empty list or an unknown country code returns the
 * first record, as from_number[:1] does (null when empty).
 */
export function selectTwilioFromNumber<T extends TwilioNumberRef>(
  numbers: readonly T[],
  countryCode: string | null,
): T | null {
  if (numbers.length === 0 || !countryCode) {
    return numbers[0] ?? null;
  }
  return numbers.find((candidate) => candidate.countryCode === countryCode) ?? numbers[0];
}

/** get_twilio_status_callback_url (:24-26): the base URL joined with the status route. */
export function buildTwilioStatusCallbackUrl(baseUrl: string, uuid: string): string {
  return joinUrl(baseUrl, `/sms_twilio/status/${uuid}`);
}

// odoo.tools.urls.urljoin for the paths used here: exactly one slash between
// the base and the suffix, keeping the base scheme.
function joinUrl(base: string, suffix: string): string {
  if (!suffix) {
    return base;
  }
  if (!base) {
    return suffix;
  }
  if (base.endsWith('/') && suffix.startsWith('/')) {
    return base + suffix.slice(1);
  }
  if (!base.endsWith('/') && !suffix.startsWith('/')) {
    return `${base}/${suffix}`;
  }
  return base + suffix;
}

/**
 * Twilio POST parameters. Form values arrive as strings; numbers are allowed
 * because the Odoo tests pass ErrorCode as an int and the f-string stringifies it.
 */
export type TwilioCallbackParams = Readonly<Record<string, string | number>>;

/**
 * generate_twilio_sms_callback_signature (:29-42): HMAC-SHA1 of the callback
 * URL followed by the parameters sorted by key and concatenated as key+value,
 * base64 encoded. The company and sms uuid are resolved by the caller through
 * buildTwilioStatusCallbackUrl, and the company auth token is passed as is.
 */
export function generateTwilioSmsCallbackSignature(
  authToken: string,
  callbackUrl: string,
  callbackParams: TwilioCallbackParams,
): string {
  const sortedParams = Object.keys(callbackParams)
    .sort()
    .map((key) => `${key}${callbackParams[key]}`)
    .join('');
  return createHmac('sha1', authToken)
    .update(callbackUrl + sortedParams)
    .digest('base64');
}
