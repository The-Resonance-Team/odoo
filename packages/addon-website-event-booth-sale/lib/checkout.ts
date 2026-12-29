// Pure ports of website_event_booth_sale's controller decisions.
// Source: odoo-old/addons/website_event_booth_sale/controllers/event_booth.py
//   _prepare_booth_contact_form_values :55-60
//   _prepare_booth_main_values         :62-67
//   event_booth_registration_confirm   :20-53 (decision only)
// The routes, cart creation, address update, action_confirm, sale_reset and
// JSON/redirect responses stay in the caller.

/**
 * `_prepare_booth_contact_form_values` (event_booth.py:55-60): a payment step
 * is needed when the cart already has a total or the selected booth category
 * has a price. Odoo uses truthiness (`amount_total or price`).
 */
export function computeContactFormHasPaymentStep(input: {
  readonly cartAmountTotal: number;
  readonly boothCategoryPrice: number;
}): boolean {
  return Boolean(input.cartAmountTotal) || Boolean(input.boothCategoryPrice);
}

/**
 * `_prepare_booth_main_values` (event_booth.py:62-67): a payment step is
 * needed when the cart already has a total or any available booth category has
 * a price. Odoo uses truthiness.
 */
export function computeMainValuesHasPaymentStep(input: {
  readonly cartAmountTotal: number;
  readonly availableBoothCategoryPrices: readonly number[];
}): boolean {
  return (
    Boolean(input.cartAmountTotal) ||
    input.availableBoothCategoryPrices.some((price) => Boolean(price))
  );
}

export type BoothRegistrationConfirmAction =
  | { readonly action: 'redirect_to_cart' }
  | { readonly action: 'confirm_order' };

/**
 * `event_booth_registration_confirm` (event_booth.py:44-53): after adding the
 * booth to the cart, a non-zero order total redirects to `/shop/cart`;
 * otherwise the order is confirmed and the sale is reset before returning the
 * success payload. The cart add, confirmation, reset and success payload are
 * the caller's.
 */
export function planBoothRegistrationConfirm(input: {
  readonly cartAmountTotal: number;
}): BoothRegistrationConfirmAction {
  if (input.cartAmountTotal) {
    return { action: 'redirect_to_cart' };
  }
  return { action: 'confirm_order' };
}
