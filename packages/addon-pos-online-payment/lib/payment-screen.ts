// Pure port of the payment screen, customer display and dwell patches in
// pos_online_payment/static/src. The components and services stay with the
// caller.

import { ONLINE_PAYMENT_TYPE } from './pos-models';

/**
 * `configPaymentMethods` (`payment_screen.js:5-12`): once the order is paid an
 * online method can no longer be picked or edited.
 */
export function configPaymentMethods<T extends { type: string }>(
  paymentMethods: readonly T[],
  orderState: string,
): T[] {
  const methods = [...paymentMethods];
  return orderState === 'paid'
    ? methods.filter((paymentMethod) => paymentMethod.type !== ONLINE_PAYMENT_TYPE)
    : methods;
}

/** `updateSelectedPaymentline` guard (`payment_screen.js:13-21`). */
export function shouldUpdateSelectedPaymentLine(
  selectedLinePaymentMethodType: string | null | undefined,
  orderState: string,
): boolean {
  return !(selectedLinePaymentMethodType === ONLINE_PAYMENT_TYPE && orderState === 'paid');
}

/** `_buildDisplayPayload` (`customer_display_plugin.js:5-10`): always a fresh object. */
export function buildCustomerDisplayPayload<T extends Record<string, unknown>>(
  basePayload: T,
  onlinePaymentData?: Record<string, unknown> | null,
): T & { onlinePaymentData: Record<string, unknown> } {
  return { ...basePayload, onlinePaymentData: { ...(onlinePaymentData || {}) } };
}

/**
 * `redirectToLandingPage` wait (`payment_status_dwell.js:9-21`): the page
 * stays at least `minDwell` ms after setup before redirecting.
 */
export function remainingDwellMs(minDwell: number, dwellStart: number, now: number): number {
  return Math.max(0, minDwell - (now - dwellStart));
}
