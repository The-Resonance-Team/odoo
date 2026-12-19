// Stripe PaymentIntent / SetupIntent payloads.
// Source: Odoo 20 addons/payment_stripe/models/payment_transaction.py:21-237.

import { toMinorCurrencyUnits, type CurrencyRef } from './amounts';
import { INDIAN_MANDATES_SUPPORTED_CURRENCIES, PAYMENT_METHODS_MAPPING } from './const';
import { encodeUrlParams, joinUrl, STRIPE_RETURN_URL } from './urls';

/** The transaction operations payment_stripe creates intents for. */
export type StripeOperation = 'online_direct' | 'online_token' | 'offline' | 'validation';

/** What `_stripe_create_intent` does for an operation (payment_transaction.py:60-88). */
export interface IntentCreationPlan {
  readonly endpoint: 'setup_intents' | 'payment_intents';
  readonly offline: boolean;
  /** The idempotency-key scope, or null when no key is generated. */
  readonly idempotencyKeyScope: 'payment_intents' | null;
}

/**
 * `_stripe_create_intent` (payment_transaction.py:60-88): validation operations create a
 * SetupIntent; every other operation creates a PaymentIntent, offline ones marked as such and
 * all of them keyed for idempotency.
 */
export function planStripeIntentCreation(operation: StripeOperation): IntentCreationPlan {
  if (operation === 'validation') {
    return { endpoint: 'setup_intents', offline: false, idempotencyKeyScope: null };
  }
  return {
    endpoint: 'payment_intents',
    offline: operation === 'offline',
    idempotencyKeyScope: 'payment_intents',
  };
}

/** Map an Odoo payment method code to its Stripe code (const.py:20-30). */
export function mapPaymentMethodType(paymentMethodCode: string): string {
  return PAYMENT_METHODS_MAPPING[paymentMethodCode] ?? paymentMethodCode;
}

/** The provider-specific processing values (payment_transaction.py:21-40). */
export interface SpecificProcessingValues {
  readonly client_secret: string;
  readonly return_url: string;
}

/**
 * `_get_specific_processing_values` (payment_transaction.py:21-40): the intent client secret
 * and the return URL carrying the transaction reference. A missing intent yields an empty
 * secret.
 */
export function buildSpecificProcessingValues(input: {
  readonly clientSecret: string | null;
  readonly baseUrl: string;
  readonly reference: string;
}): SpecificProcessingValues {
  return {
    client_secret: input.clientSecret ?? '',
    return_url: `${joinUrl(input.baseUrl, STRIPE_RETURN_URL)}?${encodeUrlParams({
      reference: input.reference,
    })}`,
  };
}

/** The mandate values a module can add through `_get_mandate_values` (payment_transaction.py:683-695). */
export interface MandateValues {
  readonly amount?: number;
  readonly startDatetime?: Date;
  readonly endDatetime?: Date;
  readonly recurrenceUnit?: string | null;
  readonly recurrenceDuration?: number | null;
}

/**
 * `_stripe_prepare_mandate_options` (payment_transaction.py:203-237): Indian eMandate
 * options for a card, defaulting to a maximum of 15,000 major units starting now.
 */
export function buildMandateOptions(input: {
  readonly reference: string;
  readonly operation: StripeOperation;
  readonly currencyName: string;
  readonly currency: CurrencyRef;
  readonly mandateValues?: MandateValues;
  readonly now?: Date;
}): Readonly<Record<string, string | number>> {
  const values = input.mandateValues ?? {};
  const prefix = 'payment_method_options[card][mandate_options]';
  const options: Record<string, string | number> = {
    [`${prefix}[reference]`]: input.reference,
    [`${prefix}[amount_type]`]: 'maximum',
    [`${prefix}[amount]`]: toMinorCurrencyUnits(values.amount ?? 15000, input.currency),
    [`${prefix}[start_date]`]: Math.round(
      (values.startDatetime ?? input.now ?? new Date()).getTime() / 1000,
    ),
    [`${prefix}[interval]`]: 'sporadic',
    [`${prefix}[supported_types][]`]: 'india',
  };
  if (values.endDatetime) {
    options[`${prefix}[end_date]`] = Math.round(values.endDatetime.getTime() / 1000);
  }
  if (values.recurrenceUnit && values.recurrenceDuration) {
    options[`${prefix}[interval]`] = values.recurrenceUnit;
    options[`${prefix}[interval_count]`] = values.recurrenceDuration;
  }
  if (input.operation === 'validation') {
    options[`${prefix}[currency]`] = input.currencyName.toLowerCase();
  }
  return options;
}

/** The Stripe data of a token used for a token or offline payment. */
export interface TokenPaymentMethodValues {
  readonly providerRef: string;
  readonly stripePaymentMethod: string;
  readonly stripeMandate: string | null;
}

/** The values both PaymentIntent variants read (payment_transaction.py:124-178). */
export interface PaymentIntentBaseInput {
  readonly amount: number;
  readonly currency: CurrencyRef;
  readonly reference: string;
  readonly captureManually: boolean;
  readonly paymentMethodCode: string;
  readonly primaryPaymentMethodCode?: string | null;
  readonly shippingAddress?: Readonly<Record<string, string>>;
}

/** A PaymentIntent for a direct payment that creates or reuses a customer. */
export type DirectPaymentIntentInput = PaymentIntentBaseInput & {
  readonly operation: 'online_direct';
  readonly customerId: string;
  readonly tokenize: boolean;
  readonly mandateValues?: MandateValues;
  readonly now?: Date;
};

/** A PaymentIntent confirmed with an existing token, or charged offline. */
export type TokenPaymentIntentInput = PaymentIntentBaseInput & {
  readonly operation: 'online_token' | 'offline';
  readonly token: TokenPaymentMethodValues;
};

/** `_stripe_prepare_payment_intent_payload` inputs (payment_transaction.py:124-178). */
export type PaymentIntentInput = DirectPaymentIntentInput | TokenPaymentIntentInput;

/**
 * `_stripe_prepare_payment_intent_payload` (payment_transaction.py:124-178): the amount in
 * minor units, the capture method, the Stripe payment method type, the expanded payment
 * method and the shipping address; ACSS mandate options for direct payments; the token
 * confirmation fields for token/offline payments; the customer and optional future usage for
 * direct payments, with Indian mandate options when the currency supports them.
 */
export function buildPaymentIntentPayload(
  input: PaymentIntentInput,
): Readonly<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    amount: toMinorCurrencyUnits(input.amount, input.currency),
    currency: input.currency.name.toLowerCase(),
    description: input.reference,
    capture_method: input.captureManually ? 'manual' : 'automatic',
    'payment_method_types[]': mapPaymentMethodType(
      input.primaryPaymentMethodCode || input.paymentMethodCode,
    ),
    'expand[]': 'payment_method',
    ...input.shippingAddress,
  };
  if (input.operation === 'online_direct' && input.paymentMethodCode === 'acss_direct_debit') {
    const prefix = 'payment_method_options[acss_debit][mandate_options]';
    payload[`${prefix}[payment_schedule]`] = 'sporadic';
    payload[`${prefix}[transaction_type]`] = 'business';
  }
  if (input.operation === 'online_direct') {
    payload.customer = input.customerId;
    if (input.tokenize) {
      payload.setup_future_usage = 'off_session';
      if (INDIAN_MANDATES_SUPPORTED_CURRENCIES.has(input.currency.name)) {
        Object.assign(
          payload,
          buildMandateOptions({
            reference: input.reference,
            operation: 'online_direct',
            currencyName: input.currency.name,
            currency: input.currency,
            mandateValues: input.mandateValues,
            now: input.now,
          }),
        );
      }
    }
    return payload;
  }
  return {
    ...payload,
    confirm: true,
    customer: input.token.providerRef,
    off_session: true,
    payment_method: input.token.stripePaymentMethod,
    mandate: input.token.stripeMandate || null,
  };
}

/**
 * `_stripe_prepare_setup_intent_payload` (payment_transaction.py:104-121): the customer,
 * the reference and the Stripe payment method type, plus Indian mandate options when the
 * currency supports them.
 */
export function buildSetupIntentPayload(input: {
  readonly customerId: string;
  readonly reference: string;
  readonly paymentMethodCode: string;
  readonly currencyName: string;
  readonly currency: CurrencyRef;
  readonly mandateValues?: MandateValues;
  readonly now?: Date;
}): Readonly<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    customer: input.customerId,
    description: input.reference,
    'payment_method_types[]': mapPaymentMethodType(input.paymentMethodCode),
  };
  if (INDIAN_MANDATES_SUPPORTED_CURRENCIES.has(input.currencyName)) {
    Object.assign(
      payload,
      buildMandateOptions({
        reference: input.reference,
        operation: 'validation',
        currencyName: input.currencyName,
        currency: input.currency,
        mandateValues: input.mandateValues,
        now: input.now,
      }),
    );
  }
  return payload;
}
