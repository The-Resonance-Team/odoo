// Pure port of event.registration contact values for a generated lead.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee): _get_lead_contact_values (:213-278).
// Email normalization and phone formatting are caller-provided, like in
// addon-crm; the partner write behind them is not ported.

import { prepareValuesFromPartner, type PartnerContactRef } from './partner-values';
import { findFirstNotNull, pythonStr, sortedById } from './records';

export interface ContactPartner extends PartnerContactRef {
  readonly id: bigint;
  readonly email: string | null;
  readonly emailNormalized: string | null;
}

export interface ContactRegistration {
  readonly id: bigint;
  readonly name: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly companyName: string | null;
  /** `partner_id`; null for the empty partner. */
  readonly partner: ContactPartner | null;
  /** `event_id[:1].name`. */
  readonly eventName: string;
}

export interface LeadContactOptions {
  /** `env.ref('base.public_partner').id`. */
  readonly publicPartnerId: bigint | null;
  /** `tools.email_normalize`; the raw email by default. */
  readonly normalizeEmail?: (email: string) => string | null;
  /** `registration._phone_format(fname='phone', country=partner.country_id)`. */
  readonly formatRegistrationPhone?: (
    registration: ContactRegistration,
    countryId: bigint | null,
  ) => string | null;
  /** `partner._phone_format(fname='phone')`. */
  readonly formatPartnerPhone?: (partner: ContactPartner) => string | null;
}

export interface LeadContactValues {
  readonly name: string;
  readonly partnerId: bigint | null;
  readonly contactName?: string | null;
  readonly emailFrom?: string | null;
  readonly partnerName?: string | null;
  readonly phone?: string | null;
  readonly langId?: bigint | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateId?: bigint | null;
  readonly countryId?: bigint | null;
  readonly function?: string | null;
  readonly website?: string | null;
}

/**
 * `_get_lead_contact_values` (event_registration.py:213-278): the first
 * registration partner that is not the public partner is kept only when a
 * single registration's email and phone still match it; otherwise the
 * registration values win. With a partner the lead gets the prepared partner
 * values, without one its contact name, email, company, phone and no
 * language.
 */
export function getLeadContactValues(
  registrations: readonly ContactRegistration[],
  options: LeadContactOptions,
): LeadContactValues {
  const sorted = sortedById(registrations);

  // Odoo's next() yields the first registration whose partner differs from
  // the public partner, even when that partner is empty (falsy).
  const candidate = sorted.find(
    (registration) => (registration.partner?.id ?? null) !== options.publicPartnerId,
  );
  let validPartner = candidate?.partner ?? null;

  if (registrations.length === 1 && validPartner) {
    const registration = registrations[0];
    if (registration.email && validPartner.email) {
      const normalized = options.normalizeEmail?.(registration.email) ?? registration.email;
      if (validPartner.emailNormalized && normalized !== validPartner.emailNormalized) {
        validPartner = null;
      } else if (!validPartner.emailNormalized && validPartner.email !== registration.email) {
        validPartner = null;
      }
    }

    if (validPartner && registration.phone && validPartner.phone) {
      const phoneFormatted =
        options.formatRegistrationPhone?.(registration, validPartner.countryId) ??
        registration.phone;
      const partnerPhoneFormatted =
        options.formatPartnerPhone?.(validPartner) ?? validPartner.phone;
      if (phoneFormatted && partnerPhoneFormatted && phoneFormatted !== partnerPhoneFormatted) {
        validPartner = null;
      }
      if (
        (!phoneFormatted || !partnerPhoneFormatted) &&
        registration.phone !== (validPartner?.phone ?? null)
      ) {
        validPartner = null;
      }
    }
  }

  const registrationPhone = findFirstNotNull(sorted.map((registration) => registration.phone));
  const registrationCompany = findFirstNotNull(
    sorted.map((registration) => registration.companyName),
  );

  type ContactFields = Omit<LeadContactValues, 'name' | 'partnerId'>;
  let contactValues: ContactFields;
  if (validPartner) {
    contactValues = {
      ...prepareValuesFromPartner({ partner: validPartner }),
      ...(!validPartner.email
        ? { emailFrom: findFirstNotNull(sorted.map((registration) => registration.email)) }
        : {}),
      ...(!validPartner.phone ? { phone: registrationPhone } : {}),
      ...(!validPartner.parentName ? { partnerName: registrationCompany } : {}),
    };
  } else {
    contactValues = {
      contactName: findFirstNotNull(sorted.map((registration) => registration.name)),
      emailFrom: findFirstNotNull(sorted.map((registration) => registration.email)),
      partnerName: registrationCompany,
      phone: registrationPhone,
      langId: null,
    };
  }

  const contactName =
    validPartner?.name ||
    findFirstNotNull(sorted.map((registration) => registration.name)) ||
    findFirstNotNull(sorted.map((registration) => registration.email));

  return {
    ...contactValues,
    name: `${pythonStr(sorted[0]?.eventName)} - ${pythonStr(contactName)}`,
    partnerId: validPartner?.id ?? null,
  };
}
