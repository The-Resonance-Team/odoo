// Gelato delivery address bridge for eCommerce checkout.
// Odoo 20 sources:
// odoo-old/addons/website_sale_gelato/models/res_partner.py:10-31
// odoo-old/addons/website_sale_gelato/views/address_templates.xml (field limits)
// odoo-old/addons/sale_gelato/models/res_partner.py:44-64 (length-limit definition)
//
// The bridge enforces Gelato's address length limits during website checkout
// when the order contains Gelato products. The limit values are defined by
// sale_gelato and mirrored by the website_sale_gelato address template.

/** Address fields subject to Gelato maximum length limits. */
export type GelatoAddressField = 'street' | 'street2' | 'city' | 'zip' | 'phone';

/**
 * Maximum character lengths enforced for Gelato addresses.
 * Source: sale_gelato res.partner._gelato_check_address_length_limit and
 * website_sale_gelato address_templates.xml.
 */
export const GELATO_ADDRESS_MAX_LENGTHS: Readonly<Record<GelatoAddressField, number>> = {
  street: 35,
  street2: 35,
  city: 30,
  zip: 15,
  phone: 25,
};

/** Address values checked against Gelato limits. Missing/empty values are ignored. */
export type GelatoAddressInput = Partial<Record<GelatoAddressField, string | false | null>>;

/** One field that exceeds the Gelato limit. */
export interface GelatoAddressLengthError {
  readonly field: GelatoAddressField;
  readonly limit: number;
  readonly length: number;
}

/**
 * Returns the fields whose values exceed Gelato's maximum length.
 * Mirrors the check in sale_gelato `_gelato_check_address_length_limit`
 * (res_partner.py:44-64): only set (truthy) values are checked.
 */
export function getGelatoAddressLengthErrors(
  address: GelatoAddressInput,
): GelatoAddressLengthError[] {
  const errors: GelatoAddressLengthError[] = [];
  for (const field of Object.keys(GELATO_ADDRESS_MAX_LENGTHS) as GelatoAddressField[]) {
    const value = address[field];
    const limit = GELATO_ADDRESS_MAX_LENGTHS[field];
    if (value && value.length > limit) {
      errors.push({ field, limit, length: value.length });
    }
  }
  return errors;
}

/** Whether the address is within Gelato's length limits. */
export function isGelatoAddressLengthValid(address: GelatoAddressInput): boolean {
  return getGelatoAddressLengthErrors(address).length === 0;
}

/**
 * Port of `res.partner._check_delivery_address` (website_sale_gelato).
 *
 * The base `website_sale` check runs first (its result is `baseOk`). When it
 * passes and the order contains Gelato products, the Gelato address length limit
 * is enforced; a ValidationError from that check is treated as "address not
 * acceptable" (returns false), matching Odoo's catch-and-return-False.
 */
export function checkDeliveryAddressForGelato(input: {
  readonly baseOk: boolean;
  readonly orderHasGelatoProducts: boolean;
  /** Result of the Gelato length-limit check; ignored when no Gelato products. */
  readonly gelatoAddressLengthValid: boolean;
}): boolean {
  if (!input.baseOk) {
    return false;
  }
  if (!input.orderHasGelatoProducts) {
    return true;
  }
  return input.gelatoAddressLengthValid;
}

/**
 * Convenience form of the bridge: computes the Gelato length-limit validity
 * from the address when the order contains Gelato products.
 */
export function isDeliveryAddressAcceptableForGelato(input: {
  readonly baseOk: boolean;
  readonly orderHasGelatoProducts: boolean;
  readonly address: GelatoAddressInput;
}): boolean {
  return checkDeliveryAddressForGelato({
    baseOk: input.baseOk,
    orderHasGelatoProducts: input.orderHasGelatoProducts,
    gelatoAddressLengthValid: isGelatoAddressLengthValid(input.address),
  });
}

/**
 * Website checkout field max lengths applied by the Gelato address template
 * (views/address_templates.xml). Keys are the address field ids/names used by
 * the template; values match `GELATO_ADDRESS_MAX_LENGTHS` where applicable.
 */
export const GELATO_CHECKOUT_FIELD_MAX_LENGTHS: Readonly<Record<string, number>> = {
  phone: 25,
  street: 35,
  street2: 35,
  zip: 15,
  city: 30,
};
