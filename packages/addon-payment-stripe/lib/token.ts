// Stripe token data decisions.
// Source: Odoo 20 addons/payment_stripe/models/payment_transaction.py:416-466 and
// models/payment_token.py:17-48.

import type { StripePaymentData, StripeTransactionOperation } from './transaction';

/** The token values `_extract_token_values` builds (payment_transaction.py:416-466). */
export interface ExtractedTokenValues {
  readonly paymentDetails: string | null;
  readonly providerRef: string;
  readonly stripePaymentMethod: string;
  readonly stripeMandate: string | null;
}

/** What token extraction needs next. */
export type TokenExtractionPlan =
  | { readonly kind: 'missing_payment_method' }
  | { readonly kind: 'fetch_payment_method'; readonly customerId: string }
  | { readonly kind: 'token'; readonly values: ExtractedTokenValues };

/**
 * `_extract_token_values` (payment_transaction.py:416-466): the token values, or the fetch the
 * method would make when the payment method has no detail for its type. The API request is
 * caller-supplied.
 */
export function extractTokenValues(
  paymentData: StripePaymentData,
  operation: StripeTransactionOperation,
): TokenExtractionPlan {
  const paymentMethod = paymentData.payment_method;
  if (!paymentMethod || typeof paymentMethod === 'string') {
    return { kind: 'missing_payment_method' };
  }
  let customerId: string | undefined;
  let mandate: string | null = null;
  if (operation === 'online_direct') {
    customerId = paymentData.payment_intent?.customer;
    const details = paymentData.payment_intent?.charges?.data?.[0]?.payment_method_details;
    const detailsType = details?.type;
    const typeDetails =
      details && typeof detailsType === 'string' ? details[detailsType] : undefined;
    if (typeDetails && typeof typeDetails === 'object') {
      mandate = (typeDetails as { readonly mandate?: string | null }).mandate ?? null;
    }
  } else {
    customerId = paymentData.setup_intent?.customer;
  }
  const typeDetails = paymentMethod[paymentMethod.type];
  if (!typeDetails) {
    return customerId
      ? { kind: 'fetch_payment_method', customerId }
      : { kind: 'missing_payment_method' };
  }
  return {
    kind: 'token',
    values: {
      paymentDetails:
        typeof typeDetails === 'object' && typeDetails !== null
          ? ((typeDetails as { readonly last4?: string | null }).last4 ?? null)
          : null,
      providerRef: customerId ?? '',
      stripePaymentMethod: paymentMethod.id,
      stripeMandate: mandate,
    },
  };
}

/** The outcome of migrating a pre-SCA token (payment_token.py:17-48). */
export type LegacyTokenMigration =
  | { readonly kind: 'converted'; readonly paymentMethodId: string }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `_stripe_sca_migrate_customer` response handling (payment_token.py:17-48): the first card
 * payment method of the customer becomes the token's Stripe payment method; none is an error.
 * The API request itself is caller-supplied.
 */
export function planLegacyTokenMigration(response: {
  readonly data?: readonly { readonly id?: string }[];
}): LegacyTokenMigration {
  const paymentMethodId = response.data?.[0]?.id;
  if (!paymentMethodId) {
    return { kind: 'error', message: 'Unable to convert payment token to new API.' };
  }
  return { kind: 'converted', paymentMethodId };
}
