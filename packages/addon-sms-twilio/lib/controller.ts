// Pure ports of the Twilio status callback decisions.
// Source: odoo-old/addons/sms_twilio/controllers/controllers.py (pinned 67611077d3ee):
//   TWILIO_CODE_TO_FAILURE_TYPE :9-18
//   TWILIO_TO_SMS_STATE_ERRORS  :20-23
//   TWILIO_TO_SMS_STATE         :25-37
//   update_sms_status           :44-76 (validation and mapping only)
//   _validate_twilio_signature  :78-86 (comparison only)
// The HTTP route, request objects, tracker search and writes stay in the caller.

import { timingSafeEqual } from 'node:crypto';

import type { SmsState } from '@odoo/addon-sms';

/** Twilio delivery error codes to the sms failure type (controllers.py:9-18). */
export const TWILIO_CODE_TO_FAILURE_TYPE: Readonly<Record<string, string>> = {
  '30002': 'expired', // Account suspended
  '30003': 'invalid_destination', // Unreachable destination handset
  '30004': 'rejected', // Message blocked
  '30005': 'invalid_destination', // Unknown destination handset
  '30006': 'not_allowed', // Landline or unreachable carrier
  '30007': 'rejected', // Carrier violation
  '30008': 'not_delivered', // Unknown error
};

/** Twilio error statuses and their sms state (controllers.py:20-23). */
export const TWILIO_TO_SMS_STATE_ERRORS: Readonly<Record<string, SmsState>> = {
  failed: 'error',
  undelivered: 'error',
};

/** Twilio message statuses to the sms state (controllers.py:25-37). */
export const TWILIO_TO_SMS_STATE: Readonly<Record<string, SmsState>> = {
  // https://www.twilio.com/docs/messaging/api/message-resource#message-status-values
  queued: 'outgoing',
  sending: 'process',
  sent: 'pending',
  delivered: 'sent',
  receiving: 'process',
  received: 'pending',
  accepted: 'outgoing',
  scheduled: 'outgoing',
  canceled: 'canceled',
  ...TWILIO_TO_SMS_STATE_ERRORS,
};

const SMS_UUID_RE = /^[0-9a-f]{32}$/;

/** The uuid check of `update_sms_status` (controllers.py:46-49). */
export function isValidSmsUuid(uuid: string): boolean {
  return SMS_UUID_RE.test(uuid);
}

/** The status check of `update_sms_status` (controllers.py:52-54); null means not found. */
export function mapTwilioStatusToSmsState(status: string): SmsState | null {
  return Object.hasOwn(TWILIO_TO_SMS_STATE, status) ? TWILIO_TO_SMS_STATE[status] : null;
}

/**
 * The failure type of `update_sms_status` (controllers.py:67-72): the mapped
 * ErrorCode, else null for 'failed' and 'not_delivered' for the other error
 * statuses.
 */
export function resolveTwilioFailureType(
  status: string,
  errorCode?: string | number | null,
): string | null {
  const code = errorCode === null || errorCode === undefined ? null : String(errorCode);
  const mapped =
    code !== null && Object.hasOwn(TWILIO_CODE_TO_FAILURE_TYPE, code)
      ? TWILIO_CODE_TO_FAILURE_TYPE[code]
      : null;
  return mapped ?? (status === 'failed' ? null : 'not_delivered');
}

/**
 * `_validate_twilio_signature` comparison (controllers.py:78-86), constant
 * time: hmac.compare_digest of the computed and received X-Twilio-Signature.
 */
export function isValidTwilioSignature(expected: string, received: string): boolean {
  const expectedBytes = Buffer.from(expected, 'utf8');
  const receivedBytes = Buffer.from(received, 'utf8');
  return (
    expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes)
  );
}
