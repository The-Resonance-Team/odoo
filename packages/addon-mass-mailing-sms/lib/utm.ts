// Pure ports of Odoo 20 mass_mailing_sms UTM decisions.
// Source: addons/mass_mailing_sms/models/utm_mixin.py

/** UTM refs added by mass_mailing_sms (utm_mixin.py:9-15). */
export const MASS_MAILING_SMS_UTM_REFS = {
  'mass_mailing_sms.utm_medium_sms': ['SMS', 'utm.medium'],
  'mass_mailing_sms.utm_source_mass_sms': ['Mass SMS', 'utm.source'],
} as const satisfies Readonly<Record<string, readonly [string, string]>>;

export type MassMailingSmsUtmRef = keyof typeof MASS_MAILING_SMS_UTM_REFS;
