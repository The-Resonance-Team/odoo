// Checkout step navigation and per-step completion checks.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/website_checkout_step.py:27-178.

import { addCheckoutAlert } from './checkout-alerts';
import type { CheckoutAlert } from './checkout-alerts';
import { SHOP_PATH } from './shop-path';

/** One `website.checkout.step` row. */
export interface CheckoutStep {
  readonly id: number;
  readonly stepHref: string;
  readonly sequence: number;
  readonly websiteId: number | false | null;
  readonly showInBreadcrumb?: boolean;
  readonly isPublished?: boolean;
}

export interface CheckoutStepFilter {
  readonly additional?: (step: CheckoutStep) => boolean;
}

/**
 * `_get_step_by_href` domain (:27-33) restricted to one website, without the
 * ORM: `step_href = href` and `website_id = website.id`, optionally ANDed with
 * an extra predicate.
 */
export function filterCheckoutSteps(
  steps: readonly CheckoutStep[],
  websiteId: number,
  filter: CheckoutStepFilter = {},
): CheckoutStep[] {
  return steps.filter(
    (step) => step.websiteId === websiteId && (!filter.additional || filter.additional(step)),
  );
}

/** `_get_step_by_href` (:27-33): the first matching step, like `search(..., limit=1)`. */
export function getStepByHref(
  steps: readonly CheckoutStep[],
  href: string,
  websiteId: number,
  additional?: (step: CheckoutStep) => boolean,
): CheckoutStep | undefined {
  return steps.find(
    (step) =>
      step.websiteId === websiteId && step.stepHref === href && (!additional || additional(step)),
  );
}

/** `_get_next_steps` (:35-46): same website, greater sequence, ordered by sequence. */
export function getNextSteps(
  step: CheckoutStep,
  steps: readonly CheckoutStep[],
  options: CheckoutStepFilter & { readonly limit?: number } = {},
): CheckoutStep[] {
  return filterCheckoutSteps(steps, Number(step.websiteId), {
    additional: (candidate) =>
      candidate.sequence > step.sequence && (!options.additional || options.additional(candidate)),
  })
    .sort((a, b) => a.sequence - b.sequence)
    .slice(0, options.limit ?? Number.POSITIVE_INFINITY);
}

/** `_get_previous_steps` (:48-59): same website, smaller sequence, ordered by sequence DESC. */
export function getPreviousSteps(
  step: CheckoutStep,
  steps: readonly CheckoutStep[],
  options: CheckoutStepFilter & { readonly limit?: number } = {},
): CheckoutStep[] {
  return filterCheckoutSteps(steps, Number(step.websiteId), {
    additional: (candidate) =>
      candidate.sequence < step.sequence && (!options.additional || options.additional(candidate)),
  })
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, options.limit ?? Number.POSITIVE_INFINITY);
}

/** A checkout address as the completion checks read it. */
export interface CheckoutAddressFacts {
  readonly id: number;
  readonly canBeEditedByCustomer: boolean;
  readonly isComplete: boolean;
}

/**
 * The sale order values the checkout step checks read. Each field mirrors one
 * Odoo compute or helper so the checks themselves stay pure.
 */
export interface CheckoutOrderFacts {
  readonly isPublicUser: boolean;
  readonly accountOnCheckout: string;
  readonly isCartReadyForCheckout: boolean;
  readonly isAnonymousCart: boolean;
  readonly hasDeliverableProducts: boolean;
  readonly deliveryAddress?: CheckoutAddressFacts;
  readonly billingAddress?: CheckoutAddressFacts;
  readonly isCartReadyForPayment: boolean;
  readonly isCommitmentDateValid: boolean;
  readonly cartTaxesAndPricesChanged: boolean;
}

/** Outcome of one step completion check: a redirect and any alert it added. */
export interface CheckoutCompletion {
  readonly redirect?: string;
  readonly alerts: readonly CheckoutAlert[];
}

/** Message added on an incomplete delivery address (:129-132). */
export const DELIVERY_ADDRESS_WARNING =
  'Your delivery address appears to be incomplete or invalid. Please ensure all required fields are correctly filled and try again.';

/** Message added on an incomplete billing address (:146-149). */
export const BILLING_ADDRESS_WARNING =
  'Your billing address appears to be incomplete or invalid. Please ensure all required fields are correctly filled and try again.';

function addressRedirect(address: CheckoutAddressFacts, type: 'delivery' | 'billing'): string {
  return `/shop/address?partner_id=${address.id}&address_type=${type}`;
}

/** `_check_shop_cart_completion` (:103-118). `order` is absent like an empty recordset. */
export function checkShopCartCompletion(order?: CheckoutOrderFacts): CheckoutCompletion {
  if (!order) return { redirect: SHOP_PATH, alerts: [] };
  if (order.isPublicUser && order.accountOnCheckout === 'mandatory') {
    return { redirect: '/web/login?redirect=/shop/checkout', alerts: [] };
  }
  if (!order.isCartReadyForCheckout) return { redirect: '/shop/cart', alerts: [] };
  return { alerts: [] };
}

/** `_check_shop_address_completion` (:120-151). */
export function checkShopAddressCompletion(order: CheckoutOrderFacts): CheckoutCompletion {
  const alerts: CheckoutAlert[] = [];
  if (order.isAnonymousCart) return { redirect: '/shop/address', alerts };

  const delivery = order.deliveryAddress;
  if (order.hasDeliverableProducts && delivery?.canBeEditedByCustomer && !delivery.isComplete) {
    alerts.push(...addCheckoutAlert([], 'warning', DELIVERY_ADDRESS_WARNING));
    return { redirect: addressRedirect(delivery, 'delivery'), alerts };
  }

  const billing = order.billingAddress;
  if (billing?.canBeEditedByCustomer && !billing.isComplete) {
    alerts.push(...addCheckoutAlert([], 'warning', BILLING_ADDRESS_WARNING));
    return { redirect: addressRedirect(billing, 'billing'), alerts };
  }
  return { alerts };
}

/** `_check_shop_checkout_completion` (:153-162). */
export function checkShopCheckoutCompletion(order: CheckoutOrderFacts): CheckoutCompletion {
  if (!order.isCartReadyForPayment) return { redirect: '/shop/checkout', alerts: [] };
  return { alerts: [] };
}

/** `_check_shop_payment_completion` (:164-178). */
export function checkShopPaymentCompletion(order: CheckoutOrderFacts): CheckoutCompletion {
  if (!order.isCommitmentDateValid) return { redirect: '/shop/checkout', alerts: [] };
  if (order.cartTaxesAndPricesChanged) return { redirect: '/shop/payment', alerts: [] };
  return { alerts: [] };
}

/** `_validate_completion` (:80-95): route the check to the matching step href. */
export function checkCheckoutStepCompletion(
  stepHref: string,
  order?: CheckoutOrderFacts,
): CheckoutCompletion {
  switch (stepHref) {
    case '/shop/cart':
      return checkShopCartCompletion(order);
    case '/shop/address':
      return order ? checkShopAddressCompletion(order) : { alerts: [] };
    case '/shop/checkout':
      return order ? checkShopCheckoutCompletion(order) : { alerts: [] };
    case '/shop/payment':
      return order ? checkShopPaymentCompletion(order) : { alerts: [] };
    default:
      return { alerts: [] };
  }
}

/** Result of walking the steps before the current one. */
export interface CheckoutProgress {
  readonly redirect?: string;
  readonly alerts: readonly CheckoutAlert[];
}

/**
 * `validate_checkout_progress` (:61-78): check every previous step in
 * ascending sequence and stop at the first redirect. The step lookup and the
 * checks are the pure halves of the ORM calls.
 */
export function validateCheckoutProgress(
  steps: readonly CheckoutStep[],
  stepHref: string,
  websiteId: number,
  order: CheckoutOrderFacts | undefined,
  checkCompletion: (
    href: string,
    order?: CheckoutOrderFacts,
  ) => CheckoutCompletion = checkCheckoutStepCompletion,
): CheckoutProgress {
  const current = getStepByHref(steps, stepHref, websiteId);
  if (!current) return { alerts: [] };

  const alerts: CheckoutAlert[] = [];
  for (const previous of getPreviousSteps(current, steps).sort((a, b) => a.sequence - b.sequence)) {
    const completion = checkCompletion(previous.stepHref, order);
    alerts.push(...completion.alerts);
    if (completion.redirect) return { redirect: completion.redirect, alerts };
  }
  return { alerts };
}
