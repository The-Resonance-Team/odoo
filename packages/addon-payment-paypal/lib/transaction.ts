// Pure port of payment_paypal/models/payment_transaction.py decisions
// (Odoo 20 @ 67611077d3ee). The record, its fields, the API requests and the
// state writes stay with the caller; these functions decide.
import { PAYMENT_STATUS_MAPPING, VAULT_WEBHOOK_EVENTS } from './const';
import type { PaypalPaymentData } from './data';
import { extractUrlParams } from './urls';

export interface PaypalFlowContext {
  readonly providerCode: string;
  readonly operation: string;
  readonly paymentMethodCode: string;
}

export type PaypalProcessingMode = 'default' | 'card_validation' | 'order';

/**
 * `_get_specific_processing_values` branch (payment_transaction.py:38-63):
 * 'default' delegates to super(), 'card_validation' creates a setup token and
 * 'order' creates an order.
 */
export function getSpecificProcessingValuesMode(context: PaypalFlowContext): PaypalProcessingMode {
  const isCardValidation =
    context.operation === 'validation' && context.paymentMethodCode === 'card';
  if (
    context.providerCode !== 'paypal' ||
    (context.operation !== 'online_direct' && !isCardValidation)
  ) {
    return 'default';
  }
  return isCardValidation ? 'card_validation' : 'order';
}

export type PaypalRenderingMode = 'default' | 'setup_token' | 'order';

/**
 * `_get_specific_rendering_values` branch (payment_transaction.py:65-108):
 * 'default' delegates, 'setup_token' creates a setup token, 'order' creates an
 * order for the wallet or the alternative payment method.
 */
export function getSpecificRenderingValuesMode(context: PaypalFlowContext): PaypalRenderingMode {
  const isValidation = context.operation === 'validation';
  if (context.providerCode !== 'paypal' || (isValidation && context.paymentMethodCode === 'card')) {
    return 'default';
  }
  return isValidation ? 'setup_token' : 'order';
}

export interface PaypalLink {
  readonly rel?: string | null;
  readonly href?: string | null;
  readonly method?: string | null;
}

/**
 * `next(link["href"] for link in links if link["rel"] == action_rel)`
 * (payment_transaction.py:98-101): the approve link for a validation,
 * otherwise the payer-action link. Python raises StopIteration; this throws.
 */
export function selectPayerActionUrl(links: readonly PaypalLink[], isValidation: boolean): string {
  const relation = isValidation ? 'approve' : 'payer-action';
  const link = links.find((candidate) => candidate.rel === relation);
  if (!link?.href) throw new Error(`no ${relation} link in the PayPal response`);
  return link.href;
}

export interface PaypalRenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: Record<string, string>;
}

/** The rendering values `_get_specific_rendering_values` returns (:102-107). */
export function getRenderingValues(
  links: readonly PaypalLink[],
  isValidation: boolean,
): PaypalRenderingValues {
  const apiUrl = selectPayerActionUrl(links, isValidation);
  return { api_url: apiUrl, http_method: 'get', url_params: extractUrlParams(apiUrl) };
}

export type Paypal3dsPolicy = 'SCA_ALWAYS' | 'SCA_WHEN_REQUIRED';

/** `_get_paypal_3ds_policy` (payment_transaction.py:...): the config parameter. */
export function getPaypal3dsPolicy(is3dsRequired: boolean): Paypal3dsPolicy {
  return is3dsRequired ? 'SCA_ALWAYS' : 'SCA_WHEN_REQUIRED';
}

export type PaypalUpdateAction = 'cancel' | 'ignore' | 'pending' | 'done' | 'canceled' | 'error';

export interface PaypalUpdatePlan {
  readonly action: PaypalUpdateAction;
  readonly providerReference?: string | null;
  readonly paypalType?: string | null;
  readonly paymentMethodCode?: string | null;
  readonly landingRoute?: string | null;
  readonly stateMessage?: string | null;
}

export const CUSTOMER_LEFT_MESSAGE = 'The customer left the payment page.';
export const PAYMENT_DECLINED_MESSAGE = 'The payment was declined by PayPal.';

/**
 * `_apply_updates` decision tree (payment_transaction.py:...): which state
 * Odoo sets and the values it writes first. 'cancel' with the left-page
 * message is Odoo's empty-payment-data branch; 'ignore' is a vault
 * notification, which carries no payment state.
 */
export function getPaymentUpdatePlan(paymentData: PaypalPaymentData | null): PaypalUpdatePlan {
  if (!paymentData) return { action: 'cancel', stateMessage: CUSTOMER_LEFT_MESSAGE };
  if (paymentData.event_type && VAULT_WEBHOOK_EVENTS.includes(paymentData.event_type)) {
    return { action: 'ignore' };
  }

  const paymentStatus = paymentData.status ?? null;
  const base = {
    providerReference: paymentData.id ?? null,
    paypalType: paymentData.txn_type ?? null,
    paymentMethodCode: Object.keys(paymentData.payment_source ?? {})[0] ?? null,
  };

  if (paymentStatus === 'PAYER_ACTION_REQUIRED') {
    return { ...base, action: 'pending', landingRoute: paymentData.landing_route ?? null };
  }
  if (includesStatus(PAYMENT_STATUS_MAPPING.pending, paymentStatus)) {
    return { ...base, action: 'pending', stateMessage: paymentData.pending_reason ?? null };
  }
  if (includesStatus(PAYMENT_STATUS_MAPPING.done, paymentStatus))
    return { ...base, action: 'done' };
  if (includesStatus(PAYMENT_STATUS_MAPPING.cancel, paymentStatus)) {
    return { ...base, action: 'canceled' };
  }
  if (includesStatus(PAYMENT_STATUS_MAPPING.error, paymentStatus)) {
    return {
      ...base,
      action: 'error',
      stateMessage: paymentData.state_message ?? PAYMENT_DECLINED_MESSAGE,
    };
  }
  return {
    ...base,
    action: 'error',
    stateMessage: `Received data with invalid payment status: ${paymentStatus ?? 'None'}`,
  };
}

function includesStatus(statuses: readonly string[], status: string | null): boolean {
  return status !== null && statuses.includes(status);
}

/** `_extract_reference` for PayPal: the reference id echoed in the payment data. */
export function extractReference(paymentData: PaypalPaymentData): string | null {
  return paymentData.reference_id ?? null;
}

export interface PaypalAmountData {
  readonly amount: number;
  readonly currency_code: string | null;
}

/** `_extract_amount_data` (payment_transaction.py:...): null for vault events. */
export function extractAmountData(paymentData: PaypalPaymentData): PaypalAmountData | null {
  if (paymentData.event_type && VAULT_WEBHOOK_EVENTS.includes(paymentData.event_type)) {
    return null;
  }
  const amountData = paymentData.amount ?? {};
  const amount = amountData.value;
  if (amount === undefined || amount === null) {
    throw new TypeError("float() argument must be a string or a number, not 'NoneType'");
  }
  return {
    amount: Number.parseFloat(String(amount)),
    currency_code: amountData.currency_code ?? null,
  };
}

export interface PaypalTokenValues {
  readonly provider_ref?: string;
  readonly payment_details?: string | null;
}

/**
 * `_extract_token_values` (payment_transaction.py:...): an asynchronous vault
 * approval or a missing vault id yields no token (Odoo logs and continues).
 */
export function extractTokenValues(
  paymentData: PaypalPaymentData,
  paymentMethodCode: string,
): PaypalTokenValues {
  const paymentSource = paymentData.payment_source?.[paymentMethodCode] ?? {};
  const vaultData = paymentSource.attributes?.vault ?? {};
  if (vaultData.status === 'APPROVED') return {};
  const vaultId = vaultData.id;
  if (!vaultId) return {};
  return {
    provider_ref: vaultId,
    payment_details:
      paymentSource.last_digits ??
      paymentSource.name?.given_name ??
      paymentSource.email_address ??
      null,
  };
}
