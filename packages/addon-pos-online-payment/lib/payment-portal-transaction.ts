// Pure port of the transaction and confirmation routes of Odoo 20
// pos_online_payment/controllers/payment_portal.py (`:170-336`). The
// controller, the recordsets, the row lock and the transaction creation stay
// with the caller.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import { isValidAmount, landingRoute, payRoute } from './payment-portal';

export const VALIDATION_PAYMENT_NOT_ALLOWED =
  'A validation payment cannot be used for a Point of Sale online payment.';
export const PARTNER_MISMATCH = 'The provided partner_id is different than expected.';
export const TOKENIZATION_NOT_AVAILABLE = 'Tokenization is not available for logged out customers.';
export const INVALID_CURRENCY = 'The currency is invalid.';
export const NOTHING_TO_PAY = 'There is nothing to pay for this order.';
export const PAYMENT_ALREADY_PROCESSING =
  "It looks like a payment for this order is already being processed — maybe from this device, maybe from another. If you continue, you risk to pay the order twice. Only continue if you're sure the earlier attempt was abandoned.";
export const AMOUNT_CHANGED = 'The amount to pay has changed. Please refresh the page.';
export const PAYMENT_OPTION_REQUIRED = 'A payment option must be specified.';
export const INVALID_FLOW =
  'The payment should either be direct, with redirection, or made by a token.';
export const INVALID_TOKEN = 'The payment token is invalid.';
export const INVALID_PROVIDER = 'The payment provider is invalid.';

/** Extra kwargs `_validate_transaction_kwargs` allows for this route (`:211`). */
export const TRANSACTION_ALLOWED_EXTRA_KEYS = ['override_pending_payment'] as const;

export const PAYMENT_FLOWS = ['redirect', 'direct', 'token'] as const;

export interface OnlinePaymentTransactionRequest {
  isValidation: boolean;
  providedPartnerId?: number | null;
  expectedPartnerId: number;
  loggedIn: boolean;
  tokenizationRequested: boolean;
  flow?: string | null;
  currencyActive: boolean;
  amountToPay: number;
  rounding: number;
  pendingTransactionExists: boolean;
  overridePendingPayment: boolean;
  amount: number;
  /** `kwargs.get('payment_method_id') or kwargs.get('token_id')`. */
  paymentOptionId?: number | null;
  providerId?: number | null;
  allowedProviderIds: readonly number[];
  allowedTokenIds: readonly number[];
  exitRoute?: string | null;
}

export interface OnlinePaymentErrorResponse {
  state: 'error';
  state_message: string;
  pos_online_payment_nothing_to_pay?: true;
  pos_online_payment_conflict?: true;
  exit_route: string | null;
}

export type OnlinePaymentTransactionCheck =
  | { kind: 'ok' }
  | { kind: 'error'; message: string }
  | { kind: 'response'; response: OnlinePaymentErrorResponse };

/**
 * The checks of `pos_order_pay_transaction` (`payment_portal.py:170-283`) in
 * Odoo order. Two outcomes are returned to the page as an error state
 * (nothing to pay, payment already processing); the rest raise.
 */
export function checkOnlinePaymentTransaction(
  input: OnlinePaymentTransactionRequest,
): OnlinePaymentTransactionCheck {
  const error = (message: string): OnlinePaymentTransactionCheck => ({ kind: 'error', message });
  const response = (
    stateMessage: string,
    flags: Partial<OnlinePaymentErrorResponse>,
  ): OnlinePaymentTransactionCheck => ({
    kind: 'response',
    response: {
      state: 'error',
      state_message: stateMessage,
      exit_route: input.exitRoute ?? null,
      ...flags,
    },
  });

  if (input.isValidation) return error(VALIDATION_PAYMENT_NOT_ALLOWED);
  if (input.providedPartnerId != null && input.providedPartnerId !== input.expectedPartnerId) {
    return error(PARTNER_MISMATCH);
  }
  if (!input.loggedIn && (input.tokenizationRequested || input.flow === 'token')) {
    return error(TOKENIZATION_NOT_AVAILABLE);
  }
  if (!input.currencyActive) return error(INVALID_CURRENCY);
  if (!isValidAmount(input.amountToPay, input.rounding)) {
    return response(NOTHING_TO_PAY, { pos_online_payment_nothing_to_pay: true });
  }
  if (input.pendingTransactionExists && !input.overridePendingPayment) {
    return response(PAYMENT_ALREADY_PROCESSING, { pos_online_payment_conflict: true });
  }
  if (compareCurrencyAmounts(input.amount, input.amountToPay, input.rounding) !== 0) {
    return error(AMOUNT_CHANGED);
  }
  if (!input.paymentOptionId) return error(PAYMENT_OPTION_REQUIRED);
  const flow = input.flow;
  if (!flow || !(PAYMENT_FLOWS as readonly string[]).includes(flow)) return error(INVALID_FLOW);
  if (flow === 'token') {
    if (!input.allowedTokenIds.includes(input.paymentOptionId)) return error(INVALID_TOKEN);
  } else if (input.providerId == null || !input.allowedProviderIds.includes(input.providerId)) {
    return error(INVALID_PROVIDER);
  }
  return { kind: 'ok' };
}

export interface TransactionKwargsContext {
  partnerId: number;
  partnerPhone?: string | null;
  posOrderId: number;
  loggedIn: boolean;
  currencyId: number;
}

/**
 * The kwargs preparation of `pos_order_pay_transaction`
 * (`payment_portal.py:240-262`): the partner wins over the request, the POS
 * order goes to `custom_create_values` (tokenize is disabled for a logged out
 * customer), the currency is the order's, the prefix is computed from the
 * order and the top-level `pos_order_id` is removed.
 */
export function prepareTransactionKwargs(
  kwargs: Readonly<Record<string, unknown>>,
  context: TransactionKwargsContext,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...kwargs };
  result.partner_id = context.partnerId;
  result.partner_phone = context.partnerPhone ?? null;
  const customCreateValues: Record<string, unknown> = { pos_order_id: context.posOrderId };
  result.custom_create_values = customCreateValues;
  if (!context.loggedIn) customCreateValues.tokenize = false;
  result.currency_id = context.currencyId;
  result.reference_prefix = null;
  delete result.pos_order_id;
  return result;
}

/** The landing route stored on the created transaction (`:280-284`). */
export function transactionLandingRoute(
  posOrderId: number,
  accessToken: string,
  exitRoute?: string | null,
  txId?: number | null,
): string {
  return landingRoute(posOrderId, accessToken, exitRoute, txId);
}

export interface PayConfirmationContext {
  state: 'error' | 'tx_error' | 'success';
  exit_route: string | null;
  pay_route: string;
  pos_order_id?: number;
  order_reference?: string;
  tx_reference?: string;
  amount?: number;
  provider_name?: string;
}

/** The initial rendering context of `pos_order_pay_confirmation` (`:285-296`). */
export function initialPayConfirmationContext(
  posOrderId: number,
  accessToken: string,
  exitRoute?: string | null,
): PayConfirmationContext {
  return {
    state: 'error',
    exit_route: exitRoute ?? null,
    pay_route: payRoute(posOrderId, accessToken, exitRoute),
  };
}

/** `tx_sudo.pos_order_id.id != pos_order_sudo.id` (`:303-305`). */
export function confirmationMatchesOrder(
  txPosOrderId?: number | null,
  posOrderId?: number | null,
): boolean {
  return Boolean(txPosOrderId) && txPosOrderId === posOrderId;
}

/** The context values read from the order and the transaction (`:307-315`). */
export function confirmationTransactionValues(input: {
  posOrderId: number;
  orderReference: string;
  txReference: string;
  amount: number;
  providerName: string;
}): Pick<
  PayConfirmationContext,
  'pos_order_id' | 'order_reference' | 'tx_reference' | 'amount' | 'provider_name'
> {
  return {
    pos_order_id: input.posOrderId,
    order_reference: input.orderReference,
    tx_reference: input.txReference,
    amount: input.amount,
    provider_name: input.providerName,
  };
}

/** `if tx_sudo.state not in ('authorized', 'done')` (`:317-319`). */
export function confirmationState(txState: string): 'tx_error' | 'success' {
  return txState === 'authorized' || txState === 'done' ? 'success' : 'tx_error';
}
