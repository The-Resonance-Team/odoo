// Pure port of the Gelato address checks and payload of res.partner
// (odoo-old/addons/sale_gelato/models/res_partner.py:13-88), plus the
// payment.utils.split_partner_name it calls (addons/payment/utils.py:231-242).
// ORM field reads, translations and the ValidationError stay with the caller.

import {
  COUNTRIES_WITHOUT_ZIPCODE,
  GELATO_ADDRESS_MAX_LENGTHS,
  GELATO_REQUIRED_ADDRESS_FIELDS,
} from './constants';
import type { GelatoAddressPayload } from './types';

/** The res.partner values the Gelato address methods read. */
export interface GelatoAddress {
  readonly name: string | null;
  readonly street: string | null;
  readonly street2?: string | null;
  readonly city: string | null;
  readonly zip?: string | null;
  readonly countryCode: string | null;
  readonly email: string | null;
  readonly phone?: string | null;
  readonly stateCode?: string | null;
  /** `commercial_company_name`, related to the commercial partner's name. */
  readonly commercialCompanyName?: string | null;
}

type AddressField =
  | (typeof GELATO_REQUIRED_ADDRESS_FIELDS)[number]
  | keyof typeof GELATO_ADDRESS_MAX_LENGTHS;

/** English `_description_string` values: res.partner field strings, defaulting to the field name. */
const FIELD_LABELS = {
  city: 'City',
  country: 'Country',
  email: 'Email',
  name: 'Name',
  street: 'Street',
  street2: 'Street2',
  zip: 'Zip',
  phone: 'Phone',
} as const satisfies Record<AddressField, string>;

function addressFieldValue(address: GelatoAddress, field: AddressField): string | null | undefined {
  switch (field) {
    case 'country':
      return address.countryCode;
    case 'city':
      return address.city;
    case 'email':
      return address.email;
    case 'name':
      return address.name;
    case 'street':
      return address.street;
    case 'street2':
      return address.street2;
    case 'zip':
      return address.zip;
    case 'phone':
      return address.phone;
  }
}

/** Python `len()` counts code points; JS `.length` counts UTF-16 code units. */
function characterCount(value: string): number {
  return [...value].length;
}

export function isCountryWithoutZipcode(countryCode: string | null | undefined): boolean {
  return countryCode != null && COUNTRIES_WITHOUT_ZIPCODE.includes(countryCode);
}

/** `_gelato_ensure_address_is_complete` (res_partner.py:22-43): the ValidationError message or null. */
export function checkGelatoAddressCompleteness(address: GelatoAddress): string | null {
  const requiredFields: AddressField[] = [...GELATO_REQUIRED_ADDRESS_FIELDS];
  if (!isCountryWithoutZipcode(address.countryCode)) requiredFields.push('zip');
  const missingFields = requiredFields.filter((field) => !addressFieldValue(address, field));
  if (missingFields.length === 0) return null;
  return `The following required address fields are missing: ${missingFields
    .map((field) => FIELD_LABELS[field])
    .join(', ')}`;
}

/** `_gelato_check_address_length_limit` (res_partner.py:45-64): the ValidationError message or null. */
export function checkGelatoAddressLength(address: GelatoAddress): string | null {
  const exceedingFields: string[] = [];
  for (const field of Object.keys(
    GELATO_ADDRESS_MAX_LENGTHS,
  ) as (keyof typeof GELATO_ADDRESS_MAX_LENGTHS)[]) {
    const value = addressFieldValue(address, field);
    const limit = GELATO_ADDRESS_MAX_LENGTHS[field];
    if (value && characterCount(value) > limit) {
      exceedingFields.push(`${FIELD_LABELS[field]} (max ${limit} characters)`);
    }
  }
  if (exceedingFields.length === 0) return null;
  return `The following address fields are too long: ${exceedingFields.join(', ')}`;
}

/** `_gelato_validate_address` (res_partner.py:13-20): completeness first, then lengths. */
export function validateGelatoAddress(address: GelatoAddress): string | null {
  return checkGelatoAddressCompleteness(address) ?? checkGelatoAddressLength(address);
}

/** `payment.utils.split_partner_name` (payment/utils.py:231-242); an empty name raises like `parts[-1]`. */
export function splitPartnerName(name: string): readonly [string, string] {
  const parts = name.split(/\s+/).filter((part) => part.length > 0); // Python str.split()
  if (parts.length === 1) return [parts[0], ''];
  if (parts.length === 0) throw new RangeError('parts[-1]: list index out of range');
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** Python `value[:max]` slices by code point, not by UTF-16 code unit. */
function truncate(value: string, max: number): string {
  return [...value].slice(0, max).join('');
}

/** `_gelato_prepare_address_payload` (res_partner.py:66-88). */
export function prepareGelatoAddressPayload(address: GelatoAddress): GelatoAddressPayload {
  const [firstName, lastName] = splitPartnerName(address.name ?? '');
  return {
    companyName: truncate(address.commercialCompanyName || '', 60),
    firstName: truncate(firstName || lastName, 25), // Gelato requires a first name.
    lastName: truncate(lastName, 25),
    addressLine1: address.street,
    addressLine2: address.street2 ?? null,
    state: address.stateCode ?? null,
    city: address.city,
    postCode: address.zip ?? null,
    country: address.countryCode,
    email: address.email,
    phone: address.phone || '',
  };
}
