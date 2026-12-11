// Pure ports of the hr.applicant partner phone and email computes.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee)
//   _compute_partner_phone_sanitized :231-235
//   _compute_partner_phone_email    :238-244
// `_phone_format` (phone_validation) and res.partner reads stay in the caller:
// the formatted number and the partner values are inputs.

export interface PartnerPhoneSanitizedValues {
  /** `_phone_format(fname="partner_phone")`: the E.164 number, or null. */
  readonly formattedPhone: string | null;
  readonly partnerPhone: string | null;
}

/**
 * `_compute_partner_phone_sanitized` (:231-235): the formatted number, with
 * the raw phone as the fallback (`or`, so an empty format also falls back).
 */
export function computePartnerPhoneSanitized(values: PartnerPhoneSanitizedValues): string | null {
  return values.formattedPhone || values.partnerPhone;
}

export interface PartnerPhoneEmailValues {
  readonly partnerId: bigint | null;
  /** `partner_id.email`. */
  readonly partnerEmail: string | null;
  /** `partner_id.phone`. */
  readonly partnerPhone: string | null;
  /** The current `email_from`. */
  readonly emailFrom: string | null;
  /** The current `partner_phone`. */
  readonly currentPartnerPhone: string | null;
}

export interface PartnerPhoneEmail {
  readonly emailFrom: string | null;
  readonly partnerPhone: string | null;
}

/**
 * `_compute_partner_phone_email` (:238-244): without a partner nothing
 * changes; with one, the email is overwritten from the partner and the phone
 * only fills an empty value.
 */
export function computePartnerPhoneEmail(values: PartnerPhoneEmailValues): PartnerPhoneEmail {
  if (values.partnerId == null) {
    return { emailFrom: values.emailFrom, partnerPhone: values.currentPartnerPhone };
  }
  return {
    emailFrom: values.partnerEmail,
    partnerPhone: values.currentPartnerPhone || values.partnerPhone,
  };
}
