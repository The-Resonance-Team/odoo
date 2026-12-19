// Pure ports of the website_sale_stock extensions of res.partner.
// Source: odoo-old/addons/website_sale_stock/models/res_partner.py (pinned
// 67611077d3ee):16-82. Searches, creates, writes and the active_test context
// stay in the caller.

import type { Domain, DomainTerm } from './domain';
import type { PickupLocationData } from './pickup';

// ---------------------------------------------------------------------------
// _get_delivery_address_domain (models/res_partner.py:16-20)
// ---------------------------------------------------------------------------

/**
 * _get_delivery_address_domain (res_partner.py:16-20): pickup point addresses
 * are excluded from the delivery address list. Odoo intersects its super
 * domain with this term; a flat domain with the term appended is the same
 * conjunction.
 */
export function excludePickupAddresses(domain: Domain): Domain {
  return [...domain, ['pickup_delivery_method_id', '=', false]];
}

// ---------------------------------------------------------------------------
// _address_from_json (models/res_partner.py:22-79)
// ---------------------------------------------------------------------------

/** The customer address a pickup location is attached to. */
export interface PickupAddressParent {
  readonly id: bigint;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
}

export interface PickupAddressPlanInput {
  /** The parsed JSON location, null when empty. */
  readonly location: PickupLocationData | null;
  readonly parent: PickupAddressParent;
  readonly pickupDeliveryMethodId: bigint | null;
  /** res.country id resolved from location.country_code by the caller. */
  readonly countryId: bigint | null;
  /** res.country.state id resolved from location.state and countryId by the caller. */
  readonly stateId: bigint | null;
  /** The partner found by searching buildPickupAddressDomain, if any. */
  readonly existingPartnerId: bigint | null;
}

export interface PickupAddressUpdateValues {
  readonly email: string | null;
  readonly phone: string | null;
}

export interface PickupAddressCreateValues {
  readonly parent_id: bigint;
  readonly type: 'delivery';
  readonly name: string;
  readonly street: string;
  readonly city: string;
  readonly state_id: bigint | null;
  readonly zip: string;
  readonly country_id: bigint | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly pickup_delivery_method_id: bigint | null;
  readonly pickup_location_data: PickupLocationData;
}

export type PickupAddressPlan =
  | {
      readonly kind: 'update';
      readonly partnerId: bigint;
      readonly values: PickupAddressUpdateValues;
    }
  | { readonly kind: 'create'; readonly values: PickupAddressCreateValues };

/**
 * _address_from_json state lookup (res_partner.py:41-48): the state is only
 * searched when the location names one and a country was found.
 */
export function shouldLookupState(state: string | undefined, countryId: bigint | null): boolean {
  return Boolean(state) && countryId !== null;
}

export interface PickupAddressDomainInput {
  readonly location: PickupLocationData;
  readonly parentId: bigint;
  readonly pickupDeliveryMethodId: bigint | null;
  readonly countryId: bigint | null;
  readonly stateId: bigint | null;
}

/**
 * _address_from_json search domain (res_partner.py:52-61): an address with the
 * same street, city, state, country, parent and pickup method. Odoo compares
 * many2one fields with False when unset, hence false for a missing id.
 */
export function buildPickupAddressDomain(input: PickupAddressDomainInput): readonly DomainTerm[] {
  const stateId = shouldLookupState(input.location.state, input.countryId) ? input.stateId : null;
  return [
    ['street', '=', input.location.street],
    ['city', '=', input.location.city],
    ['state_id', '=', stateId ?? false],
    ['country_id', '=', input.countryId ?? false],
    ['type', '=', 'delivery'],
    ['parent_id', '=', input.parentId],
    ['pickup_delivery_method_id', '=', input.pickupDeliveryMethodId ?? false],
  ];
}

/**
 * _address_from_json (res_partner.py:22-79): an empty location resolves no
 * address (null). An existing partner only receives the parent's email and
 * phone; otherwise the plan creates a delivery child named after the location
 * or the parent, with the pickup method and the raw location data.
 */
export function planPickupAddress(input: PickupAddressPlanInput): PickupAddressPlan | null {
  if (input.location === null || Object.keys(input.location).length === 0) return null;
  if (input.existingPartnerId !== null) {
    return {
      kind: 'update',
      partnerId: input.existingPartnerId,
      values: { email: input.parent.email, phone: input.parent.phone },
    };
  }
  const stateId = shouldLookupState(input.location.state, input.countryId) ? input.stateId : null;
  return {
    kind: 'create',
    values: {
      parent_id: input.parent.id,
      type: 'delivery',
      name: input.location.name || input.parent.name,
      street: input.location.street,
      city: input.location.city,
      state_id: stateId,
      zip: input.location.zip_code,
      country_id: input.countryId,
      email: input.parent.email,
      phone: input.parent.phone,
      pickup_delivery_method_id: input.pickupDeliveryMethodId,
      pickup_location_data: input.location,
    },
  };
}

// ---------------------------------------------------------------------------
// _can_be_edited_by_current_customer (models/res_partner.py:81-82)
// ---------------------------------------------------------------------------

/**
 * _can_be_edited_by_current_customer (res_partner.py:81-82): the super
 * decision and no pickup delivery method; a pickup point is never editable by
 * the customer.
 */
export function canEditPickupAddress(
  superResult: boolean,
  pickupDeliveryMethodId: bigint | null,
): boolean {
  return superResult && pickupDeliveryMethodId === null;
}
