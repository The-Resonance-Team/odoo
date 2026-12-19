// `payment.transaction` processing decisions.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:913-1121
// (`_process`, `_validate_amount`, `_extract_amount_data`, `_tokenize`,
// `_extract_token_values`), :1475-1500 (`_search_by_reference`,
// `_extract_reference`), and :1599-1608 (`_requires_payment_instructions`).

import { compareCurrencyAmounts } from '@odoo/pkg-currency';
import { floatRound } from '@odoo/pkg-currency/float-round';

import { currencyMinorUnits } from './tables/currency-minor-units';
import type { TransactionOperation, TransactionState } from './payment-types';

export interface ProcessPlan {
  /** Whether the amount must be validated after applying updates. */
  readonly validateAmount: boolean;
  /**
   * Whether tokenization was requested. It only runs when the state is still
   * `authorized` or `done` after validation, as in Odoo.
   */
  readonly tokenize: boolean;
}

/**
 * Plan the post-update steps of `_process`
 * (payment_transaction.py:984-1003): amount validation for successful
 * states, then tokenization when requested.
 */
export function planProcessing(state: TransactionState, tokenize: boolean): ProcessPlan {
  const shouldValidateAmount = state === 'authorized' || state === 'done';
  return { validateAmount: shouldValidateAmount, tokenize: shouldValidateAmount && tokenize };
}

/** The amount data a provider extracts from its payment data. */
export interface AmountData {
  readonly amount?: number | null;
  readonly currencyCode?: string | null;
  readonly precisionDigits?: number | null;
}

export type AmountValidation =
  | { readonly status: 'skipped'; readonly reason: 'validation-operation' | 'no-amount-data' }
  | { readonly status: 'ok' }
  | { readonly status: 'error'; readonly message: string };

/**
 * Validate the transaction amount and currency against the payment data.
 *
 * Odoo `_validate_amount` (payment_transaction.py:1023-1072): skipped for
 * validation operations and when the provider returns null amount data. The
 * amount and currency are required (a zero amount counts as missing), refund
 * amounts are negated, the transaction amount is rounded DOWN at the ISO
 * minor unit (or the provider precision), both sides are compared with the
 * currency rounding, and the currency code must match. Odoo raises no error:
 * it sets the transaction to `error`; the port returns the decision.
 */
export function validateAmount(options: {
  readonly operation: TransactionOperation | null;
  readonly amount: number;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
  readonly currencyRounding: number;
  readonly amountData: AmountData | null;
}): AmountValidation {
  if (options.operation === 'validation') {
    return { status: 'skipped', reason: 'validation-operation' };
  }
  if (options.amountData === null) {
    return { status: 'skipped', reason: 'no-amount-data' };
  }

  let amount = options.amountData.amount;
  const currencyCode = options.amountData.currencyCode;
  if (!amount || !currencyCode) {
    return {
      status: 'error',
      message: 'The amount or currency is missing from the payment data.',
    };
  }
  if (options.operation === 'refund') amount = -amount;

  const precisionDigits =
    options.amountData.precisionDigits ??
    currencyMinorUnits(options.currencyName, options.currencyDecimalPlaces);
  const transactionAmount = floatRound(options.amount, {
    precisionDigits,
    roundingMethod: 'DOWN',
  });
  if (compareCurrencyAmounts(amount, transactionAmount, options.currencyRounding) !== 0) {
    return {
      status: 'error',
      message: "The amount from the payment data doesn't match the one from the transaction.",
    };
  }
  if (currencyCode !== options.currencyName) {
    return {
      status: 'error',
      message: "The currency from the payment data doesn't match the one from the transaction.",
    };
  }
  return { status: 'ok' };
}

/** `_extract_amount_data` base (payment_transaction.py:1074-1085): no data. */
export function defaultAmountData(): AmountData {
  return {};
}

/** `_extract_reference` base (payment_transaction.py:935-946). */
export function extractReference(paymentData: Readonly<Record<string, unknown>>): string | null {
  const reference = paymentData.reference;
  return typeof reference === 'string' ? reference : null;
}

/** `_extract_token_values` base (payment_transaction.py:1110-1121): none. */
export function defaultTokenValues(): Record<string, unknown> {
  return {};
}

/** Whether `_tokenize` has token values to create a token with. */
export function shouldCreateToken(tokenValues: Readonly<Record<string, unknown>>): boolean {
  return Object.keys(tokenValues).length > 0;
}

/** The create values of `_tokenize` (payment_transaction.py:1087-1108). */
export function buildTokenCreateValues(
  transaction: {
    readonly providerId: number;
    readonly paymentMethodId: number;
    readonly partnerId: number;
  },
  tokenValues: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return {
    providerId: transaction.providerId,
    paymentMethodId: transaction.paymentMethodId,
    partnerId: transaction.partnerId,
    ...tokenValues,
  };
}

/**
 * The write guard of `payment.transaction.write`
 * (payment_transaction.py:301-312): direct writes are refused unless the
 * caller opts into a safe write.
 */
export function checkWriteAllowed(paymentSafeWrite: boolean): string | null {
  return paymentSafeWrite
    ? null
    : 'Payment transactions should not be updated directly. Either use _record() to queue payment data for processing, or pass payment_safe_write=True to the context after ensuring that the update can tolerate a rollback.';
}

/** `_ensure_provider_is_active` (payment_transaction.py:864-871). */
export function checkProviderIsActive(active: boolean): string | null {
  return active ? null : 'The provider must not be archived to make a request.';
}

/** `_requires_payment_instructions` base (payment_transaction.py:1602-1610). */
export function requiresPaymentInstructions(): boolean {
  return false;
}
