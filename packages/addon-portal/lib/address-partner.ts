import { type CountryAddressInput, getPartnerCityField } from './address-country';
import type { Domain } from './domain';

/**
 * `_get_frontend_writable_fields` (res_partner.py:11-19): the fields a
 * portal/public user may change on their contact and address records. Odoo
 * builds a new set on every call, so does this port.
 */
export function getFrontendWritableFields(): Set<string> {
  return new Set([
    'name',
    'phone',
    'email',
    'street',
    'street2',
    'city',
    'city_id',
    'state_id',
    'country_id',
    'zip',
    'zipcode',
    'vat',
    'parent_name',
  ]);
}

/** `_can_edit_country` (res_partner.py:21-23): always true in the base addon. */
export function canEditCountry(): boolean {
  return true;
}

/** `_has_confirmed_documents` (res_partner.py:25-28): false in the base addon. */
export function hasConfirmedDocuments(): boolean {
  return false;
}

/** The `res.partner` values `_is_main_contact` reads (res_partner.py:30-42). */
export interface MainContactInput {
  readonly id: number;
  readonly parentId: number | null;
  readonly commercialPartnerChildIds: readonly number[];
  readonly commercialPartnerChildTypes: Readonly<Record<number, string>>;
  readonly commercialPartnerUserIds: readonly number[];
}

/**
 * `_is_main_contact` (res_partner.py:30-42): a partner without parent is the
 * main contact; otherwise the commercial partner must have exactly one
 * contact child, that child must be this partner, and the commercial partner
 * must have no users.
 */
export function isMainContact(partner: MainContactInput): boolean {
  if (!partner.parentId) return true;
  const contactChildren = partner.commercialPartnerChildIds.filter(
    (id) => partner.commercialPartnerChildTypes[id] === 'contact',
  );
  return (
    contactChildren.length === 1 &&
    contactChildren[0] === partner.id &&
    partner.commercialPartnerUserIds.length === 0
  );
}

/** Inputs of `_can_be_edited_by_current_customer` (res_partner.py:44-55). */
export interface CanBeEditedInput {
  readonly partnerId: number;
  /** `_get_current_partner()` result id, or null for an empty partner. */
  readonly currentPartnerId: number | null;
  /** Ids found by the `child_of` commercial partner search with type in invoice/delivery/other. */
  readonly commercialPartnerChildrenIds: readonly number[];
}

/**
 * `_can_be_edited_by_current_customer` (res_partner.py:44-55): the current
 * partner itself, or one of the commercial partner's invoice/delivery/other
 * children. The search is supplied by the caller.
 */
export function canBeEditedByCurrentCustomer(input: CanBeEditedInput): boolean {
  if (input.partnerId === input.currentPartnerId) return true;
  return input.commercialPartnerChildrenIds.includes(input.partnerId);
}

/**
 * `_get_current_partner` (res_partner.py:57-61): the current user's partner,
 * or the empty partner for a public user.
 */
export function getCurrentPartner(input: {
  readonly isPublic: boolean;
  readonly userPartnerId: number;
}): number | null {
  return input.isPublic ? null : input.userPartnerId;
}

/**
 * `_get_delivery_address_domain` (res_partner.py:63-67): the record and its
 * descendants, restricted to delivery/other addresses or the record itself.
 */
export function getDeliveryAddressDomain(ids: readonly number[], id: number): Domain {
  return [
    ['id', 'child_of', [...ids]],
    '|',
    ['type', 'in', ['delivery', 'other']],
    ['id', '=', id],
  ];
}

/**
 * `all()` over the read values of the mandatory fields: Python truthiness of
 * `''`, `0`, `[]`, `{}` and `None` is false. NaN is the one documented
 * difference (truthy in Python, falsy in JavaScript); no address field is a
 * float.
 */
export function valuesComplete(
  values: Readonly<Record<string, unknown>>,
  fields: Iterable<string>,
): boolean {
  for (const field of fields) {
    if (!values[field]) return false;
  }
  return true;
}

/** Inputs of `_check_billing_address`/`_check_delivery_address` (res_partner.py:69-94). */
export interface CheckAddressInput {
  readonly country: CountryAddressInput | null | undefined;
  /** `self.read(mandatory_fields)[0]`. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly addressRequired?: boolean;
}

/** `_check_billing_address` (res_partner.py:69-79). */
export function checkBillingAddress(input: CheckAddressInput): boolean {
  return valuesComplete(
    input.values,
    getMandatoryBillingAddressFields(input.country, input.addressRequired ?? true),
  );
}

/** `_check_delivery_address` (res_partner.py:81-94). */
export function checkDeliveryAddress(input: CheckAddressInput): boolean {
  return valuesComplete(
    input.values,
    getMandatoryDeliveryAddressFields(input.country, input.addressRequired ?? true),
  );
}

/** Inputs of `_get_required_address_fields` (res_partner.py:96-109). */
export interface RequiredAddressFieldsInput {
  readonly addressType: 'billing' | 'delivery' | string;
  readonly country: CountryAddressInput | null | undefined;
  readonly useDeliveryAsBilling?: boolean;
  readonly addressRequired?: boolean;
}

/**
 * `_get_required_address_fields` (res_partner.py:96-109): the union of the
 * delivery and billing sets according to the address type.
 */
export function getRequiredAddressFields(input: RequiredAddressFieldsInput): Set<string> {
  const fields = new Set<string>();
  const addressRequired = input.addressRequired ?? true;
  if (input.addressType === 'delivery' || input.useDeliveryAsBilling) {
    for (const field of getMandatoryDeliveryAddressFields(input.country, addressRequired)) {
      fields.add(field);
    }
  }
  if (input.addressType === 'billing' || input.useDeliveryAsBilling) {
    for (const field of getMandatoryBillingAddressFields(input.country, addressRequired)) {
      fields.add(field);
    }
  }
  return fields;
}

/**
 * `_get_mandatory_billing_address_fields` (res_partner.py:111-122): name and
 * email, plus phone and the common address fields when an address is needed
 * (phone is not required for the quick checkout hook).
 */
export function getMandatoryBillingAddressFields(
  country: CountryAddressInput | null | undefined,
  addressRequired = true,
): Set<string> {
  const fields = new Set(['name', 'email']);
  if (!addressRequired) return fields;
  fields.add('phone');
  for (const field of getMandatoryAddressFields(country)) fields.add(field);
  return fields;
}

/** `_get_mandatory_delivery_address_fields` (res_partner.py:124-135). */
export function getMandatoryDeliveryAddressFields(
  country: CountryAddressInput | null | undefined,
  addressRequired = true,
): Set<string> {
  const fields = new Set(['name', 'email']);
  if (!addressRequired) return fields;
  fields.add('phone');
  for (const field of getMandatoryAddressFields(country)) fields.add(field);
  return fields;
}

/** `_needs_address` hook (res_partner.py:137-139): true in the base addon. */
export function needsAddress(): boolean {
  return true;
}

/**
 * `_get_mandatory_address_fields` (res_partner.py:141-156): street, the city
 * field, country, and state/zip when the country requires them.
 */
export function getMandatoryAddressFields(
  country: CountryAddressInput | null | undefined,
): Set<string> {
  const fields = new Set(['street', getPartnerCityField(country), 'country_id']);
  if (country?.stateRequired) fields.add('state_id');
  if (country?.zipApplicability === 'required') fields.add('zip');
  return fields;
}
