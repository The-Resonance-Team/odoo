// Pure ports of crm.lead partner-derived computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_name                   :388-392
//   _compute_contact_name           :394-400
//   _compute_partner_name           :402-408
//   _compute_function               :410-415
//   _compute_website                :417-422
//   _compute_lang_id                :424-438
//   _compute_partner_address_values :444-448
// with _prepare_contact_name_from_partner (:666-668),
// _prepare_partner_name_from_partner (:670-678) and
// _prepare_address_values_from_partner (:658-664).
// Partner records, res.lang lookups and translation stay in the caller.

export interface NameInput {
  readonly name: string | null;
  /** `partner_id.name`; null without a partner. */
  readonly partnerName: string | null;
}

/**
 * `_compute_name` (crm_lead.py:388-392): an unnamed lead takes the partner's
 * name as "<name>'s opportunity"; the `_()` translation is not ported.
 */
export function computeName(input: NameInput): string | null {
  if (!input.name && input.partnerName) {
    return `${input.partnerName}'s opportunity`;
  }
  return input.name;
}

export interface ContactNameInput {
  readonly contactName: string | null;
  /** The linked partner; null when there is none. */
  readonly partner: { readonly name: string | null; readonly isCompany: boolean } | null;
}

/**
 * `_compute_contact_name` (crm_lead.py:394-400) with
 * `_prepare_contact_name_from_partner` (:666-668): no partner resets the
 * contact name; a company partner contributes nothing, a person partner's
 * name wins, and the current value is the fallback.
 */
export function computeContactName(input: ContactNameInput): string | null {
  if (!input.partner) {
    return null;
  }
  const partnerContactName = input.partner.isCompany ? null : input.partner.name;
  return partnerContactName || input.contactName;
}

export interface PartnerNameInput {
  readonly partnerName: string | null;
  /** The linked partner; null when there is none. */
  readonly partner: {
    readonly name: string | null;
    readonly isCompany: boolean;
    /** `parent_id.name`. */
    readonly parentName: string | null;
  } | null;
}

/**
 * `_compute_partner_name` (crm_lead.py:402-408) with
 * `_prepare_partner_name_from_partner` (:670-678): no partner resets the
 * company name; otherwise the parent's name, then the company's own name,
 * then the current value. The source's `parent_name` elif can never add
 * anything: `parent_name` is a non-stored related of `parent_id.name`
 * (odoo-old/odoo/addons/base/models/res_partner.py:305).
 */
export function computePartnerName(input: PartnerNameInput): string | null {
  if (!input.partner) {
    return null;
  }
  let partnerName = input.partner.parentName;
  if (!partnerName && input.partner.isCompany) {
    partnerName = input.partner.name;
  }
  return partnerName || input.partnerName;
}

export interface PartnerFieldInput {
  /** Current lead value. */
  readonly value: string | null;
  /** `partner_id.function` or `partner_id.website`; null without a partner. */
  readonly partnerValue: string | null;
}

function computePartnerDerivedField(input: PartnerFieldInput): string | null {
  return !input.value || input.partnerValue ? input.partnerValue : input.value;
}

/**
 * `_compute_function` (crm_lead.py:410-415): the partner's job position wins
 * when the lead has none or the partner has one; the lead value is kept
 * otherwise.
 */
export function computeFunction(input: PartnerFieldInput): string | null {
  return computePartnerDerivedField(input);
}

/**
 * `_compute_website` (crm_lead.py:417-422): the partner's website wins when
 * the lead has none or the partner has one; the lead value is kept otherwise.
 */
export function computeWebsite(input: PartnerFieldInput): string | null {
  return computePartnerDerivedField(input);
}

export interface LangIdInput {
  readonly langId: bigint | null;
  /** The linked partner; null when there is none. */
  readonly partner: { readonly lang: string | null } | null;
  /** `{code: res.lang id}` for the partner languages of the recordset. */
  readonly langIdByCode: ReadonlyMap<string, bigint | null>;
}

/**
 * `_compute_lang_id` (crm_lead.py:424-438): only a lead with a partner is
 * touched, and the partner's language code is mapped to a res.lang id; a
 * missing code erases the value. Leads without a partner keep theirs.
 * Building the code map needs a res.lang lookup, which stays in the caller.
 */
export function computeLangId(input: LangIdInput): bigint | null {
  if (!input.partner) {
    return input.langId;
  }
  const lang = input.partner.lang;
  return (lang ? input.langIdByCode.get(lang) : null) ?? null;
}

export interface LeadAddressValues {
  readonly street: string | null;
  readonly street2: string | null;
  readonly city: string | null;
  readonly zip: string | null;
  readonly stateId: bigint | null;
  readonly countryId: bigint | null;
}

const ADDRESS_FIELDS = ['street', 'street2', 'city', 'zip', 'stateId', 'countryId'] as const;

export interface PartnerAddressValuesInput {
  /** The linked partner's address; null when there is no partner. */
  readonly partnerAddress: LeadAddressValues | null;
  readonly leadAddress: LeadAddressValues;
}

/**
 * `_compute_partner_address_values` (crm_lead.py:444-448) with
 * `_prepare_address_values_from_partner` (:658-664): if any partner address
 * field is set, all of them are copied, so a set field is never mixed with a
 * lead value; otherwise every lead value is kept.
 */
export function computePartnerAddressValues(input: PartnerAddressValuesInput): LeadAddressValues {
  const address = input.partnerAddress;
  if (address && ADDRESS_FIELDS.some((field) => Boolean(address[field]))) {
    return { ...address };
  }
  return { ...input.leadAddress };
}
