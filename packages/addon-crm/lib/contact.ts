// Pure ports of crm.lead email and phone computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_email_from :450-454 with _get_partner_email_update :680-697
//   _compute_phone      :469-473 with _get_partner_phone_update :699-717
// `tools.email_normalize` and the phone_validation formatting are not ported:
// the caller supplies their results, or the raw value is compared.

export interface EmailFromInput {
  readonly emailFrom: string | null;
  readonly partnerEmail: string | null;
  /** `tools.email_normalize(email_from)`; defaults to `emailFrom`. */
  readonly emailFromNormalized?: string | null;
  /** `tools.email_normalize(partner_email)`; defaults to `partnerEmail`. */
  readonly partnerEmailNormalized?: string | null;
}

/** Python's `normalized or raw or False`, with Odoo False modelled as null. */
function normalizedOrRaw(normalized: string | null | undefined, raw: string | null): string | null {
  return normalized || raw || null;
}

/**
 * `_compute_email_from` (crm_lead.py:450-454) through
 * `_get_partner_email_update` with `force_void=True` (:680-697): the partner's
 * email replaces the lead's when it is set and differs after normalization.
 * The raw values are compared first, so equal raw emails never update.
 */
export function computeEmailFrom(input: EmailFromInput): string | null {
  if (!input.partnerEmail) {
    return input.emailFrom;
  }
  if (input.emailFrom === input.partnerEmail) {
    return input.emailFrom;
  }
  const emailFrom = normalizedOrRaw(input.emailFromNormalized, input.emailFrom);
  const partnerEmail = normalizedOrRaw(input.partnerEmailNormalized, input.partnerEmail);
  return emailFrom === partnerEmail ? input.emailFrom : input.partnerEmail;
}

export interface PhoneInput {
  readonly phone: string | null;
  readonly partnerPhone: string | null;
  /** `_phone_format(fname='phone')` on the lead; defaults to `phone`. */
  readonly phoneFormatted?: string | null;
  /** `_phone_format(fname='phone')` on the partner; defaults to `partnerPhone`. */
  readonly partnerPhoneFormatted?: string | null;
}

/**
 * `_compute_phone` (crm_lead.py:469-473) through `_get_partner_phone_update`
 * with `force_void=True` (:699-717): the partner's phone replaces the lead's
 * when it is set and differs after formatting. The raw values are compared
 * first, so equal raw phones never update.
 */
export function computePhone(input: PhoneInput): string | null {
  if (!input.partnerPhone) {
    return input.phone;
  }
  if (input.phone === input.partnerPhone) {
    return input.phone;
  }
  const phone = normalizedOrRaw(input.phoneFormatted, input.phone);
  const partnerPhone = normalizedOrRaw(input.partnerPhoneFormatted, input.partnerPhone);
  return phone === partnerPhone ? input.phone : input.partnerPhone;
}
