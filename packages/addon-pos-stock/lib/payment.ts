// Pure parts of pos_stock's payment screen and payment validation patches:
// ship-later button visibility and the shipping address checks.

export interface PartnerAddress {
  name: string | null;
  street: string | null;
  city: string | null;
  countryId: number | null;
}

/** `shouldShowTipOrder`: the tip order is shown for ship-later orders too. */
export function shouldShowTipOrder(base: boolean, shipLater: boolean): boolean {
  return base || shipLater;
}

/** `optionalButtonValues`: the optional button is offered for ship-later orders. */
export function optionalButtonValues(base: boolean, shipLater: boolean): boolean {
  return base || shipLater;
}

/** A shipping customer needs a complete address. */
export function isShippingAddressComplete(partner: PartnerAddress): boolean {
  return Boolean(partner.name && partner.street && partner.city && partner.countryId);
}

export type ShippingValidationError = { code: 'incorrect-address' };

/** `OrderPaymentValidation.isOrderValid`: a shipping date needs an address. */
export function validateShippingOrder(input: {
  isOrderValid: boolean;
  shippingDate: string | null;
  partner: PartnerAddress;
}): { valid: boolean; error: ShippingValidationError | null } {
  if (input.isOrderValid && input.shippingDate && !isShippingAddressComplete(input.partner)) {
    return { valid: false, error: { code: 'incorrect-address' } };
  }
  return { valid: input.isOrderValid, error: null };
}

/** `shouldAskForPartner`: a shipping order always needs a partner. */
export function shouldAskForPartner(input: {
  base: boolean;
  shippingDate: string | null;
  hasPartner: boolean;
}): boolean {
  return input.base || Boolean(input.shippingDate && !input.hasPartner);
}
