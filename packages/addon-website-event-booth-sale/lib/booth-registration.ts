// Pure ports of the website_event_booth_sale booth registration decisions.
// Source: odoo-old/addons/website_event_booth_sale/controllers/event_booth.py
// (pinned 67611077d3ee):
//   event_booth_registration_confirm    :16-44
//   _prepare_booth_contact_form_values  :46-50
//   _prepare_booth_main_values          :52-56
// The HTTP routes, the cart, the payment and the QWeb rendering stay in the
// caller.

export interface BoothRegistrationConfirmInput {
  /**
   * Return of `_check_booth_registration_values` (website_event_booth): an
   * error code such as `boothError`, or falsy when the request is valid.
   */
  readonly errorCode?: string | false | null;
  /** Whether `request.cart._is_anonymous_cart()`. */
  readonly anonymousCart: boolean;
  /** `request.cart.amount_total` after the booths were added. */
  readonly amountTotal: number;
}

export type BoothRegistrationConfirmOutcome =
  | { readonly kind: 'error'; readonly error: string }
  | {
      readonly kind: 'checkout';
      /** Odoo updates the anonymous cart address before adding the booths. */
      readonly updateAddress: boolean;
      readonly url: '/shop/cart';
    }
  | { readonly kind: 'confirmed'; readonly updateAddress: boolean };

/**
 * `event_booth_registration_confirm` (:16-44): the validation error wins;
 * otherwise the booths are added to the cart and a non-zero total sends the
 * customer to the checkout, while a zero total confirms the order at once
 * (the booths are confirmed on payment). The anonymous cart address update
 * happens before the amount check, so it is part of both outcomes.
 *
 * The cart add, `action_confirm`, `sale_reset` and the success values are
 * storage or rendering and stay in the caller.
 */
export function planBoothRegistrationConfirm(
  input: BoothRegistrationConfirmInput,
): BoothRegistrationConfirmOutcome {
  if (input.errorCode) {
    return { kind: 'error', error: input.errorCode };
  }
  if (input.amountTotal) {
    return { kind: 'checkout', updateAddress: input.anonymousCart, url: '/shop/cart' };
  }
  return { kind: 'confirmed', updateAddress: input.anonymousCart };
}

/**
 * `_prepare_booth_contact_form_values` (:46-50): there is a payment step when
 * the cart already has a total or the selected booth category costs
 * something. Odoo assigns `amount_total or price` (a number) and the template
 * only tests its truthiness, so the port returns the boolean.
 */
export function hasPaymentStep(
  amountTotal: number,
  boothCategoryPrice: number | undefined,
): boolean {
  return Boolean(amountTotal) || Boolean(boothCategoryPrice);
}

/**
 * `_prepare_booth_main_values` (:52-56): there is a payment step when the cart
 * already has a total or any available booth category costs something. Same
 * truthiness note as `hasPaymentStep`.
 */
export function hasPaymentStepForCategories(
  amountTotal: number,
  boothCategoryPrices: readonly number[],
): boolean {
  return Boolean(amountTotal) || boothCategoryPrices.some((price) => Boolean(price));
}
