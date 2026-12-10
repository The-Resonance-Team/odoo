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

interface PartnerValueInput {
  readonly value: string | null;
  readonly partnerValue: string | null;
  /** Normalized/formatted `value`; defaults to it. */
  readonly valueNormalized?: string | null;
  /** Normalized/formatted `partnerValue`; defaults to it. */
  readonly partnerValueNormalized?: string | null;
}

/**
 * The shape shared by `_get_partner_email_update` and
 * `_get_partner_phone_update` with `force_void=True`: the partner's value
 * replaces the lead's when it is set and differs after normalization. The raw
 * values are compared first, so equal raw values never update.
 */
function computePartnerValueUpdate(input: PartnerValueInput): string | null {
  if (!input.partnerValue) {
    return input.value;
  }
  if (input.value === input.partnerValue) {
    return input.value;
  }
  const value = normalizedOrRaw(input.valueNormalized, input.value);
  const partnerValue = normalizedOrRaw(input.partnerValueNormalized, input.partnerValue);
  return value === partnerValue ? input.value : input.partnerValue;
}

/**
 * `_compute_email_from` (crm_lead.py:450-454) through
 * `_get_partner_email_update` with `force_void=True` (:680-697).
 */
export function computeEmailFrom(input: EmailFromInput): string | null {
  return computePartnerValueUpdate({
    value: input.emailFrom,
    partnerValue: input.partnerEmail,
    valueNormalized: input.emailFromNormalized,
    partnerValueNormalized: input.partnerEmailNormalized,
  });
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
 * with `force_void=True` (:699-717).
 */
export function computePhone(input: PhoneInput): string | null {
  return computePartnerValueUpdate({
    value: input.phone,
    partnerValue: input.partnerPhone,
    valueNormalized: input.phoneFormatted,
    partnerValueNormalized: input.partnerPhoneFormatted,
  });
}
