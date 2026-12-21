// Stripe customer and refund payloads.
// Source: Odoo 20 addons/payment_stripe/models/payment_transaction.py:181-200 and 240-266.

import { toMinorCurrencyUnits, type CurrencyRef } from './amounts';

/** The partner values `_stripe_create_customer` reads (payment_transaction.py:181-200). */
export interface CustomerPartnerValues {
  readonly id: number;
  readonly name: string;
  readonly city: string | null;
  readonly countryCode: string | null;
  readonly street: string | null;
  readonly zip: string | null;
  readonly stateName: string | null;
  readonly email: string | null;
  readonly phone: string | null;
}

/**
 * `_stripe_create_customer` payload (payment_transaction.py:181-200): the partner identity
 * and address. Odoo passes `or None` for optional values; the HTTP client drops them.
 */
export function buildCustomerPayload(
  partner: CustomerPartnerValues,
): Readonly<Record<string, string | null>> {
  return {
    'address[city]': partner.city || null,
    'address[country]': partner.countryCode || null,
    'address[line1]': partner.street || null,
    'address[postal_code]': partner.zip || null,
    'address[state]': partner.stateName || null,
    description: `Odoo Partner: ${partner.name} (id: ${partner.id})`,
    email: partner.email || null,
    name: partner.name,
    phone: (partner.phone && partner.phone.slice(0, 20)) || null,
  };
}

/**
 * `_send_refund_request` payload (payment_transaction.py:240-266): the refund is created
 * against the source payment intent, with the inverted (positive) amount in minor units.
 */
export function buildRefundPayload(input: {
  readonly paymentIntentReference: string;
  readonly amount: number;
  readonly currency: CurrencyRef;
}): Readonly<Record<string, string | number>> {
  return {
    payment_intent: input.paymentIntentReference,
    amount: toMinorCurrencyUnits(-input.amount, input.currency),
  };
}
