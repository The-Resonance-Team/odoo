// Pure port of the event.registration partner synchronization computes.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   _compute_name               :127-135
//   _compute_email              :136-144
//   _compute_phone              :145-154
//   _compute_company_name       :155-163
//   _synchronize_partner_values :223-232
// Reading the partner's contact address and writing the fields stay in the
// caller.

/** The res.partner fields `_synchronize_partner_values` reads from the contact. */
export type PartnerSyncField = 'name' | 'email' | 'phone' | 'parent_name';

/** The contact's values; Odoo False is null (or '' for Char fields). */
export interface PartnerContactValues {
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly parent_name?: string | null;
}

/** Only the non-empty values, keyed by Odoo field name. */
export type PartnerSyncValues = Partial<Record<PartnerSyncField, string>>;

/**
 * `_synchronize_partner_values` (:223-232): the requested fields of the
 * contact address that are truthy. Without a partner or contact the result is
 * empty.
 */
export function synchronizePartnerValues(
  contact: PartnerContactValues | null,
  fnames: readonly PartnerSyncField[] = ['name', 'email', 'phone'],
): PartnerSyncValues {
  if (!contact) {
    return {};
  }
  const values: PartnerSyncValues = {};
  for (const fname of fnames) {
    const value = contact[fname];
    if (value) {
      values[fname] = value;
    }
  }
  return values;
}

/** The registration fields the partner computes fill. */
export interface RegistrationPartnerValues {
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly company_name?: string | null;
}

/** The values written back, keyed by registration field. */
export type RegistrationPartnerSyncValues = Partial<
  Record<'name' | 'email' | 'phone' | 'company_name', string>
>;

/**
 * `_compute_name`, `_compute_email`, `_compute_phone` and
 * `_compute_company_name` (:127-163): each empty registration field takes the
 * matching contact value (company_name takes the contact's parent_name). Odoo
 * assigns the value or False; a field that stays empty is simply not returned.
 */
export function computeRegistrationPartnerValues(
  registration: RegistrationPartnerValues,
  contact: PartnerContactValues | null,
): RegistrationPartnerSyncValues {
  const values: RegistrationPartnerSyncValues = {};
  if (!contact) {
    return values;
  }
  if (!registration.name) {
    const name = synchronizePartnerValues(contact, ['name']).name;
    if (name) {
      values.name = name;
    }
  }
  if (!registration.email) {
    const email = synchronizePartnerValues(contact, ['email']).email;
    if (email) {
      values.email = email;
    }
  }
  if (!registration.phone) {
    const phone = synchronizePartnerValues(contact, ['phone']).phone;
    if (phone) {
      values.phone = phone;
    }
  }
  if (!registration.company_name) {
    const parentName = synchronizePartnerValues(contact, ['parent_name']).parent_name;
    if (parentName) {
      values.company_name = parentName;
    }
  }
  return values;
}
