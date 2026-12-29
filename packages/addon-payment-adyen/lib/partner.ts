// Pure port of the partner helpers of Odoo 20 payment_adyen.
// Source: odoo-old/addons/payment_adyen/utils.py:6-63.
// Recordsets stay with the caller; this module takes plain field values and
// reuses the base_address_extended street split (addon-base-address-extended).

import { splitStreet } from '@odoo/addon-base-address-extended';

/** The street fields `_get_street_split` returns. */
export interface StreetDataLike {
  readonly streetName?: string | null;
  readonly streetNumber?: string | null;
}

/** The `res.partner` values the address payload needs. */
export interface AddressPartnerLike {
  readonly city?: string | null;
  readonly countryCode?: string | null;
  readonly stateCode?: string | null;
  readonly zip?: string | null;
  readonly street?: string | null;
  /** Already-resolved `_get_street_split()` values, if the caller has them. */
  readonly streetData?: StreetDataLike | null;
}

/** The Adyen address payload. */
export interface AdyenPartnerAddress {
  readonly city: string;
  readonly country: string;
  readonly stateOrProvince: string;
  readonly postalCode: string;
  readonly street: string;
  readonly houseNumberOrName: string;
}

/** The Adyen name payload. */
export interface AdyenPartnerName {
  readonly firstName: string;
  readonly lastName: string;
}

/** `format_partner_name` (:6-14): first name(s) then the last word. */
export function formatPartnerName(partnerName: string): AdyenPartnerName {
  const parts = partnerName.trim().split(/\s+/).filter(Boolean);
  // Odoo indexes parts[-1] and raises IndexError on an empty name; the port
  // returns empty strings instead (recorded in docs/diff/payment_adyen.md).
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

/** `format_partner_address` (:41-63): the AVS payload with 'Unknown' fallbacks. */
export function formatPartnerAddress(partner: AddressPartnerLike): AdyenPartnerAddress {
  const streetData = partner.streetData ?? splitStreet(partner.street);
  // dict.get('street_name', partner.street): an explicit null is kept and
  // becomes 'Unknown', only a missing key falls back to the raw street.
  const streetName = streetData.streetName !== undefined ? streetData.streetName : partner.street;
  return {
    city: partner.city || 'Unknown',
    country: partner.countryCode || 'ZZ', // 'ZZ' if the country is not known.
    stateOrProvince: partner.stateCode || 'Unknown', // The state is not always required.
    postalCode: partner.zip || '',
    // Fill in the address fields if the format is supported, or fall back to
    // the raw address.
    street: streetName || 'Unknown',
    houseNumberOrName: streetData.streetNumber || '',
  };
}

/** The sales order values `include_partner_addresses` reads. */
export interface SaleOrderAddresses {
  readonly partnerInvoice: AddressPartnerLike;
  readonly partnerShipping: AddressPartnerLike;
}

/** `include_partner_addresses` (:17-38): only with `sale` and an order. */
export interface PartnerAddressesInput {
  readonly hasSaleOrderIdsField: boolean;
  readonly firstSaleOrder?: SaleOrderAddresses | null;
}

export interface AdyenPartnerAddresses {
  readonly billingAddress?: AdyenPartnerAddress;
  readonly deliveryAddress?: AdyenPartnerAddress;
}

export function includePartnerAddresses(input: PartnerAddressesInput): AdyenPartnerAddresses {
  if (!input.hasSaleOrderIdsField || !input.firstSaleOrder) return {};
  return {
    billingAddress: formatPartnerAddress(input.firstSaleOrder.partnerInvoice),
    deliveryAddress: formatPartnerAddress(input.firstSaleOrder.partnerShipping),
  };
}
