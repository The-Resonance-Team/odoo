// Pure selection maps for the Twilio SMS failure types.
// Source: odoo-old/addons/sms_twilio (pinned 67611077d3ee):
//   models/mail_notification.py:7-15 and models/sms_sms.py:11-19 extend the
//   failure_type selections of mail.notification and sms.sms with the same
//   entries; static/src/core/notification_model.js:6-23 maps them to messages.

/**
 * The five entries added to the failure_type selection. The trailing quote in
 * 'Authentication Error"' is in the Python source and is kept faithfully.
 */
export const TWILIO_FAILURE_TYPE_SELECTION = {
  twilio_authentication: 'Authentication Error"',
  twilio_callback: 'Incorrect callback URL',
  twilio_from_missing: 'Missing From Number',
  twilio_from_to: 'From / To identic',
  twilio_wrong_credentials: 'Twilio Wrong Credentials',
} as const;

export type TwilioFailureType = keyof typeof TWILIO_FAILURE_TYPE_SELECTION;

/** The JS `failureMessage` switch (notification_model.js:6-23), without the typo. */
export const TWILIO_FAILURE_MESSAGES: Readonly<Record<TwilioFailureType, string>> = {
  twilio_authentication: 'Authentication Error',
  twilio_callback: 'Incorrect callback URL',
  twilio_from_missing: 'Missing From Number',
  twilio_from_to: 'From / To identic',
  twilio_wrong_credentials: 'Twilio Wrong Credentials',
};

/**
 * `failureMessage` (notification_model.js:7-22): the Twilio message, or
 * undefined when the switch falls through to the patched model.
 */
export function getTwilioFailureMessage(failureType: string): string | undefined {
  return Object.hasOwn(TWILIO_FAILURE_MESSAGES, failureType)
    ? TWILIO_FAILURE_MESSAGES[failureType as TwilioFailureType]
    : undefined;
}
