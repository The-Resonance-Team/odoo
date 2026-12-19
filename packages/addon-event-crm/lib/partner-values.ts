// Pure port of crm.lead partner preparation used when a registration
// generates a lead.
// Source: odoo-old/addons/crm/models/crm_lead.py (pinned 67611077d3ee):
//   _prepare_values_from_partner     :639-656
//   _prepare_address_values_from_partner :658-664
//   _prepare_contact_name_from_partner   :666-668
//   _prepare_partner_name_from_partner   :670-678
// The crm package already ports the address, contact-name and partner-name
// pieces; this module composes them and adds the plain synced fields. The
// res.lang lookup behind lang_id stays in the caller.

import {
  computeContactName,
  computePartnerAddressValues,
  computePartnerName,
  type LeadAddressValues,
} from '@odoo/addon-crm';

export interface PartnerContactRef {
  readonly name: string | null;
  readonly isCompany: boolean;
  /** `parent_id.name`. */
  readonly parentName: string | null;
  readonly phone: string | null;
  readonly function: string | null;
  readonly website: string | null;
  readonly lang: string | null;
  /** `res.lang._get_data(code=lang).id`, resolved by the caller. */
  readonly langId: bigint | null;
  readonly street: string | null;
  readonly street2: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  readonly stateId: bigint | null;
  readonly countryId: bigint | null;
}

export interface PartnerValuesCurrent extends LeadAddressValues {
  readonly phone: string | null;
  readonly function: string | null;
  readonly website: string | null;
  readonly contactName: string | null;
  readonly partnerName: string | null;
}

export interface PreparePartnerValuesInput {
  readonly partner: PartnerContactRef;
  /** Current lead values; the empty lead (all null) by default. */
  readonly current?: Partial<PartnerValuesCurrent>;
}

export interface PreparedPartnerValues extends LeadAddressValues {
  readonly phone: string | null;
  readonly function: string | null;
  readonly website: string | null;
  readonly contactName: string | null;
  readonly partnerName: string | null;
  /** Only present when the partner has a language. */
  readonly langId?: bigint | null;
}

const EMPTY_ADDRESS: LeadAddressValues = {
  street: null,
  street2: null,
  city: null,
  zip: null,
  stateId: null,
  countryId: null,
};

/**
 * `_prepare_values_from_partner` (crm_lead.py:639-656): address fields are
 * synced all or none, phone/function/website come from the partner when set,
 * the language is only added when the partner has one, and the contact and
 * company names follow their own helpers.
 */
export function prepareValuesFromPartner(input: PreparePartnerValuesInput): PreparedPartnerValues {
  const current = input.current ?? {};
  const address = computePartnerAddressValues({
    partnerAddress: {
      street: input.partner.street,
      street2: input.partner.street2,
      city: input.partner.city,
      zip: input.partner.zip,
      stateId: input.partner.stateId,
      countryId: input.partner.countryId,
    },
    leadAddress: { ...EMPTY_ADDRESS, ...current },
  });

  return {
    ...address,
    phone: input.partner.phone || current.phone || null,
    function: input.partner.function || current.function || null,
    website: input.partner.website || current.website || null,
    contactName: computeContactName({
      contactName: current.contactName ?? null,
      partner: { name: input.partner.name, isCompany: input.partner.isCompany },
    }),
    partnerName: computePartnerName({
      partnerName: current.partnerName ?? null,
      partner: {
        name: input.partner.name,
        isCompany: input.partner.isCompany,
        parentName: input.partner.parentName,
      },
    }),
    ...(input.partner.lang ? { langId: input.partner.langId } : {}),
  };
}
