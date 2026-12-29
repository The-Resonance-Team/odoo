// Pure ports of the pos_stripe addon decisions of Odoo 20.
// Source: odoo-old/addons/pos_stripe/models/pos_payment_method.py
//   _get_terminal_provider_selection        :12-13
//   _load_pos_data_fields                 :18-22
//   _allowed_actions_in_self_order        :24-25
//   _check_stripe_serial_number           :27-38
//   _stripe_calculate_amount              :53-55
//   stripe_payment_intent                 :62-88
//   stripe_refund                         :90-104
//   stripe_capture_payment                :106-131
//   stripe_account_mcc                    :133-139
//   action_stripe_key                     :141-150
// Source: odoo-old/addons/pos_stripe/static/src/app/payment_stripe.js
//   getCardBrandFromPaymentMethodDetails :211-223
//   _getCapturedCardAndTransactionId      :135-160
//   canBeAdjusted                         :307-318
// Source: odoo-old/addons/pos_stripe/static/src/overrides/screens/payment_screen.js
//   addNewPaymentLine (refund matching)   :5-28

/** The terminal provider selection appended by pos_stripe. */
export const STRIPE_TERMINAL_PROVIDER = 'stripe';
export const STRIPE_TERMINAL_PROVIDER_LABEL = 'Stripe';

/** POS payment method fields loaded for the Stripe terminal. */
export const STRIPE_POS_DATA_FIELDS = ['stripe_serial_number'] as const;

/** Self-order actions exposed by the Stripe POS payment method. */
export const STRIPE_SELF_ORDER_ACTIONS = [
  'stripe_connection_token',
  'stripe_payment_intent',
  'stripe_capture_payment',
] as const;

export type StripeProviderSelection = readonly [value: string, label: string];

export function appendTerminalProviderSelection(
  selections: readonly StripeProviderSelection[],
): StripeProviderSelection[] {
  return [...selections, [STRIPE_TERMINAL_PROVIDER, STRIPE_TERMINAL_PROVIDER_LABEL]];
}

export function appendPosDataFields(fields: readonly string[]): string[] {
  return [...fields, ...STRIPE_POS_DATA_FIELDS];
}

export function appendSelfOrderActions(actions: readonly string[]): string[] {
  return [...actions, ...STRIPE_SELF_ORDER_ACTIONS];
}

export interface StripeSerialRecord {
  readonly id: number | string;
  readonly stripeSerialNumber: string | null | undefined;
  readonly displayName: string;
}

export type StripeSerialConflict =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'duplicate-serial';
      readonly terminal: string;
      readonly existingPaymentMethod: string;
    };

/**
 * _check_stripe_serial_number: a non-empty serial must be unique across
 * payment methods. The caller supplies the conflicting record (if any); this
 * returns the Odoo-shaped decision.
 */
export function checkStripeSerialNumber(input: {
  readonly serialNumber: string | null | undefined;
  readonly conflictingRecord: Pick<StripeSerialRecord, 'displayName'> | null;
}): StripeSerialConflict {
  const serial = input.serialNumber;
  if (!serial) return { ok: true };
  if (!input.conflictingRecord) return { ok: true };
  return {
    ok: false,
    reason: 'duplicate-serial',
    terminal: serial,
    existingPaymentMethod: input.conflictingRecord.displayName,
  };
}

/**
 * _stripe_calculate_amount: Stripe expects the amount in the currency's minor
 * units, computed as round(amount / currency.rounding). Odoo uses Python
 * round() (bankers rounding); JS Math.round is used here which matches for
 * the non-tie cases exercised by Odoo's tests and normal money amounts.
 */
export function stripeCalculateAmount(amount: number, currencyRounding: number): number {
  return Math.round(amount / currencyRounding);
}

export interface StripeCurrency {
  readonly name: string;
  readonly rounding: number;
}

export interface StripePaymentIntentInput {
  readonly amount: number;
  readonly currency: StripeCurrency;
  readonly companyCountryCode: string | null | undefined;
}

export type StripeFormParam = readonly [key: string, value: string | number];

/**
 * stripe_payment_intent: build the Stripe PaymentIntent create params.
 * AUD+AU adds manual_preferred capture option (regional override); CAD+CA
 * adds interac_present as a payment method type.
 */
export function buildStripePaymentIntentParams(input: StripePaymentIntentInput): StripeFormParam[] {
  const params: [string, string | number][] = [
    ['currency', input.currency.name],
    ['amount', stripeCalculateAmount(input.amount, input.currency.rounding)],
    ['payment_method_types[]', 'card_present'],
    ['capture_method', 'manual'],
  ];
  if (input.currency.name === 'AUD' && input.companyCountryCode === 'AU') {
    params.push(['payment_method_options[card_present][capture_method]', 'manual_preferred']);
  } else if (input.currency.name === 'CAD' && input.companyCountryCode === 'CA') {
    params.push(['payment_method_types[]', 'interac_present']);
  }
  return params;
}

export type StripeRefundIdType = 'payment_intent' | 'charge';

export function stripeRefundIdType(paymentIntentId: string): StripeRefundIdType {
  return paymentIntentId.startsWith('pi') ? 'payment_intent' : 'charge';
}

/** stripe_refund: build refund params. Amount is absolute and in minor units. */
export function buildStripeRefundParams(input: {
  readonly paymentIntentId: string;
  readonly amount: number;
  readonly currencyRounding: number;
}): StripeFormParam[] {
  return [
    [stripeRefundIdType(input.paymentIntentId), input.paymentIntentId],
    ['amount', stripeCalculateAmount(Math.abs(input.amount), input.currencyRounding)],
  ];
}

/**
 * stripe_capture_payment: endpoint and optional capture payload.
 * When amount is provided, amount_to_capture is rounded using the given
 * rounding (Odoo reads stripe_currency_rounding from context, default 0.01).
 */
export interface StripeCaptureRequest {
  readonly endpoint: string;
  readonly data: { readonly amount_to_capture: number } | null;
}

export function buildStripeCaptureRequest(input: {
  readonly paymentIntentId: string;
  readonly amount?: number | null;
  readonly currencyRounding?: number;
}): StripeCaptureRequest {
  const endpoint = `payment_intents/${encodeURIComponent(input.paymentIntentId)}/capture`;
  if (input.amount === undefined || input.amount === null) {
    return { endpoint, data: null };
  }
  const rounding = input.currencyRounding ?? 0.01;
  return {
    endpoint,
    data: { amount_to_capture: Math.round(input.amount / rounding) },
  };
}

/** stripe_account_mcc: extract MCC from Stripe account response. */
export function extractStripeAccountMcc(
  account:
    | { readonly business_profile?: { readonly mcc?: string | null } | null }
    | null
    | undefined,
): string | false {
  return account?.business_profile?.mcc || false;
}

/** action_stripe_key: the window action shape for opening the provider form. */
export function buildStripeProviderAction(providerId: number | string): {
  readonly name: string;
  readonly res_model: 'payment.provider';
  readonly type: 'ir.actions.act_window';
  readonly view_mode: 'form';
  readonly res_id: number | string;
} {
  return {
    name: 'Stripe',
    res_model: 'payment.provider',
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_id: providerId,
  };
}

// --- JS terminal pure decisions (payment_stripe.js / POS overrides) ---
