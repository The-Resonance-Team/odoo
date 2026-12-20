// Pure ports of website_event_booth's booth registration controller values.
// Source: odoo-old/addons/website_event_booth/controllers/event_booth.py
// (pinned 67611077d3ee):
//   _prepare_booth_contact_form_values         :49-76  (default contact)
//   _check_booth_registration_values           :103-118
//   _prepare_booth_registration_partner_values :138-159
//   _prepare_booth_registration_success_values :161-170
// Odoo test: tests/test_event_booth.py:26-41, a public booth registrant's
// contact carries the active language.
// The searches, the email normalization and the writes stay in the caller.

/** The contact values posted by the registration form; Odoo False is null. */
export interface BoothContactInput {
  readonly name: string | null;
  readonly email: string | null;
  readonly phone: string | null;
}

/** A res.partner reduced to the values the registration reads. */
export interface BoothPartnerRef {
  readonly id: bigint | null;
  readonly name: string | null;
  readonly email: string | null;
  readonly phone: string | null;
}

/** Values passed to the partner find-or-create for one normalized email. */
export interface BoothPartnerAdditionalValues {
  readonly phone: string | null;
  readonly name: string | null;
  readonly lang: string;
}

/**
 * The `additional_values` of `_prepare_booth_registration_partner_values`
 * (event_booth.py:144-148): keyed by the normalized email, carrying the posted
 * phone and name and the active environment language. Without a normalized
 * email Odoo passes nothing, so the map is empty. Odoo case:
 * tests/test_event_booth.py:26-41 asserts the created contact keeps fr_FR
 * when the request language is fr_FR.
 */
export function computeBoothPartnerAdditionalValues(
  normalizedEmail: string | null,
  contact: BoothContactInput,
  lang: string,
): Readonly<Record<string, BoothPartnerAdditionalValues>> {
  if (!normalizedEmail) {
    return {};
  }
  return { [normalizedEmail]: { phone: contact.phone, name: contact.name, lang } };
}

/** The values the registration confirm reads and writes back. */
export interface BoothRegistrationValues {
  readonly partnerId: bigint | null;
  readonly contactName: string | null;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
}

/**
 * `_prepare_booth_registration_partner_values` (event_booth.py:138-159)
 * without the partner lookup: a public user uses the partner found for the
 * normalized email (none without one), a logged user uses their own partner.
 * Each empty posted contact value takes the partner's value; the partner find
 * or create is the caller's.
 */
export interface BoothRegistrationPartnerInput {
  readonly isPublicUser: boolean;
  readonly contact: BoothContactInput;
  readonly normalizedEmail: string | null;
  readonly foundPartner: BoothPartnerRef | null;
  readonly userPartner: BoothPartnerRef | null;
}

export function prepareBoothRegistrationValues(
  input: BoothRegistrationPartnerInput,
): BoothRegistrationValues {
  const partner = input.isPublicUser
    ? input.normalizedEmail
      ? input.foundPartner
      : null
    : input.userPartner;
  return {
    partnerId: partner?.id ?? null,
    contactName: input.contact.name || partner?.name || null,
    contactEmail: input.contact.email || partner?.email || null,
    contactPhone: input.contact.phone || partner?.phone || null,
  };
}

/**
 * The `default_contact` of `_prepare_booth_contact_form_values`
 * (event_booth.py:52-67): a logged user gets their partner's name, email and
 * phone; a public visitor with an email gets its name, email and mobile (the
 * visitor key is mobile, not phone); otherwise nothing. Odoo keeps the keys
 * with False values; they are null here.
 */
export interface BoothVisitorContact {
  readonly name: string | null;
  readonly email: string | null;
  readonly mobile: string | null;
}

export interface BoothDefaultContact {
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly mobile?: string | null;
}

export interface BoothDefaultContactInput {
  readonly isPublicUser: boolean;
  readonly userPartner: BoothContactInput | null;
  readonly visitor: BoothVisitorContact | null;
}

export function computeDefaultContact(input: BoothDefaultContactInput): BoothDefaultContact {
  if (!input.isPublicUser) {
    return {
      name: input.userPartner?.name ?? null,
      email: input.userPartner?.email ?? null,
      phone: input.userPartner?.phone ?? null,
    };
  }
  if (input.visitor?.email) {
    return {
      name: input.visitor.name,
      email: input.visitor.email,
      mobile: input.visitor.mobile,
    };
  }
  return {};
}

/** The error codes the confirm route returns (event_booth.py:103-118). */
export type BoothRegistrationError = 'boothError' | 'boothCategoryError' | 'existingPartnerError';

/**
 * `_check_booth_registration_values` (event_booth.py:103-118): no requested
 * booth is an error, a given but missing category is an error, and a public
 * user with a normalized email already linked to a partner is an error. The
 * checks keep Odoo's order. boothCategoryExists is null when no category was
 * given; the email normalization and the partner search are the caller's.
 */
export interface BoothRegistrationCheckInput {
  readonly boothCount: number;
  readonly boothCategoryExists: boolean | null;
  readonly isPublicUser: boolean;
  readonly normalizedEmail: string | null;
  readonly existingPartnerFound: boolean;
}

export function computeBoothRegistrationError(
  input: BoothRegistrationCheckInput,
): BoothRegistrationError | null {
  if (input.boothCount === 0) {
    return 'boothError';
  }
  if (input.boothCategoryExists === false) {
    return 'boothCategoryError';
  }
  if (input.isPublicUser && input.normalizedEmail && input.existingPartnerFound) {
    return 'existingPartnerError';
  }
  return null;
}

/** The JSON payload of the confirm route (event_booth.py:161-170). */
export interface BoothRegistrationSuccess {
  readonly success: true;
  readonly event_name: string;
  readonly contact: {
    readonly name: string | null;
    readonly email: string | null;
    readonly phone: string | null;
  };
}

/**
 * `_prepare_booth_registration_success_values` (event_booth.py:161-170): the
 * success flag, the event name and the contact. Odoo returns json.dumps of
 * this dict; serializing it is the caller's.
 */
export function buildBoothRegistrationSuccess(
  eventName: string,
  values: BoothRegistrationValues,
): BoothRegistrationSuccess {
  return {
    success: true,
    event_name: eventName,
    contact: {
      name: values.contactName,
      email: values.contactEmail,
      phone: values.contactPhone,
    },
  };
}
