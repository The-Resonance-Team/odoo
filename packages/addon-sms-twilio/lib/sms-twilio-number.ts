// Pure port of the sms.twilio.number display name.
// Source: odoo-old/addons/sms_twilio/models/sms_twilio_number.py:18-20
// (pinned 67611077d3ee). The stored fields stay in the caller.

/** `_compute_display_name` (:18-20): "<number> (<country name>)". */
export function formatTwilioNumberDisplayName(number: string, countryName: string): string {
  return `${number} (${countryName})`;
}
