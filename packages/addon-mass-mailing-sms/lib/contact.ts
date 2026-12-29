// Pure ports of Odoo 20 mass_mailing_sms mailing.contact decisions.
// Source: addons/mass_mailing_sms/models/mailing_contact.py

export interface PartnerLike {
  readonly phone: string | null;
}

/**
 * `_from_partners_get_match_unique_field_names` (mailing_contact.py:13-15):
 * SMS adds phone_sanitized to the unique match fields.
 */
export function fromPartnersGetMatchUniqueFieldNames(baseFields: readonly string[]): string[] {
  return [...baseFields, 'phone_sanitized'];
}

/**
 * `_from_partners_get_create_vals` (mailing_contact.py:17-21):
 * SMS copies partner.phone into contact.mobile.
 */
export function fromPartnersGetCreateVals<T extends Record<string, unknown>>(
  baseVals: T,
  partner: PartnerLike,
): T & { mobile: string | null } {
  return { ...baseVals, mobile: partner.phone };
}
