// Pure ports of the payment_payu payment.transaction extensions.
// Source: payment_payu/models/payment_transaction.py (pinned 67611077d3ee):
//   _get_specific_rendering_values :16-50
//   _extract_reference            :53-57
//   _extract_amount_data          :59-67
//   _apply_updates                :69-108
// The ORM writes (_set_pending/_set_done/_set_error), the provider dispatch
// and the payment-method recordset lookup stay with the caller.
import {
  PAYU_PAYMENT_METHODS_MAPPING,
  PAYU_PAYMENT_METHODS_RESPONSE_MAPPING,
  PAYU_PAYMENT_RETURN_ROUTE,
  PAYU_PAYMENT_STATUS_MAPPING,
  PAYU_WEBHOOK_ROUTE,
  type PayuPaymentState,
} from './constants';
import { buildPayuRequestUrl } from './provider';
import { generatePayuSignature } from './signature';
import { joinUrl } from './urls';

/** Hardcoded `productinfo` value (payment_transaction.py:37). */
const PAYU_PRODUCT_INFO = 'Odoo Payment';

/**
 * payment.utils.split_partner_name (payment/utils.py): first name is
 * everything but the last whitespace-separated token. Python raises
 * IndexError on an empty name; this port raises an Error.
 */
function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error('cannot split an empty partner name');
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

export interface PayuRenderingValuesInput {
  /** provider.get_base_url(). */
  readonly baseUrl: string;
  readonly keyId: string;
  readonly reference: string;
  /** str(transaction.amount): PayU expects a string despite its docs. */
  readonly amount: string;
  readonly partnerName: string;
  readonly partnerEmail?: string | null;
  readonly partnerPhone?: string | null;
  readonly paymentMethodCode?: string | null;
  /** The provider's payu_merchant_salt. */
  readonly salt: string;
  readonly isLive?: boolean;
}

export type PayuRenderingParams = Readonly<Record<string, string>>;

export interface PayuRenderingValues {
  readonly api_url: string;
  readonly url_params: PayuRenderingParams;
}

/**
 * `_get_specific_rendering_values` (payment_transaction.py:16-50) for a PayU
 * transaction: the signed redirect-form payload and the payment API URL.
 */
export function buildPayuRenderingValues(input: PayuRenderingValuesInput): PayuRenderingValues {
  const returnUrl = joinUrl(input.baseUrl, PAYU_PAYMENT_RETURN_ROUTE);
  const webhookUrl = joinUrl(input.baseUrl, PAYU_WEBHOOK_ROUTE);
  const [firstName, lastName] = splitPartnerName(input.partnerName);
  const payload: Record<string, string> = {
    key: input.keyId,
    txnid: input.reference,
    amount: input.amount,
    productinfo: PAYU_PRODUCT_INFO,
    firstname: firstName,
    lastname: lastName,
    email: input.partnerEmail || '',
    phone: input.partnerPhone || '',
    surl: returnUrl,
    furl: returnUrl,
    partner_webhook_success: webhookUrl,
    partner_webhook_failure: webhookUrl,
    enforce_paymethod: PAYU_PAYMENT_METHODS_MAPPING[input.paymentMethodCode ?? ''] ?? '',
  };
  payload.hash = generatePayuSignature(payload, { salt: input.salt });
  return {
    api_url: buildPayuRequestUrl('_payment', { isLive: input.isLive ?? false }),
    url_params: payload,
  };
}

/** A callback/form value: flat scalars as PayU and Odoo send them. */
export type PayuCallbackValue = string | number | boolean | null | undefined;

export type PayuCallbackData = Readonly<Record<string, PayuCallbackValue>>;

/** `_extract_reference` (payment_transaction.py:53-57), PayU branch. */
export function extractPayuReference(paymentData: PayuCallbackData): string | null {
  const txnid = paymentData.txnid;
  return txnid === undefined || txnid === null ? null : String(txnid);
}

export interface PayuAmountData {
  readonly amount: number;
  readonly currency_code: string;
}

/** Python float() for the flat values PayU sends; invalid input throws. */
function toPayuFloat(value: PayuCallbackValue): number {
  if (value === null || value === undefined) {
    throw new Error('could not convert to float');
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  if (typeof value === 'number') {
    return value;
  }
  const text = value.trim();
  if (text === '') {
    throw new Error("could not convert string to float: ''");
  }
  const parsed = Number(text);
  if (Number.isNaN(parsed)) {
    throw new Error(`could not convert string to float: '${text}'`);
  }
  return parsed;
}

/**
 * `_extract_amount_data` (payment_transaction.py:59-67): PayU's callback has
 * no currency, so the transaction's currency code is passed through and
 * currency validation is effectively disabled while the amount is checked.
 */
export function extractPayuAmountData(
  paymentData: PayuCallbackData,
  currencyCode: string,
): PayuAmountData {
  return { amount: toPayuFloat(paymentData.amount), currency_code: currencyCode };
}

/** Inverted PAYMENT_METHODS_RESPONSE_MAPPING: PayU response code -> generic code. */
const PAYU_RESPONSE_TO_GENERIC_METHOD: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(PAYU_PAYMENT_METHODS_RESPONSE_MAPPING).map(([generic, response]) => [
    response,
    generic,
  ]),
);

/**
 * The payment-method part of `_apply_updates` (payment_transaction.py:78-86):
 * card/credit and card/debit collapse to "card", then a PayU response code
 * maps back to its generic code. A code with no mapping is returned as-is;
 * null means no mode was sent and the current method is kept.
 */
export function mapPayuPaymentMethodCode(mode: PayuCallbackValue): string | null {
  if (mode === null || mode === undefined || mode === '') {
    return null;
  }
  const code = String(mode);
  const cardCode = code === 'CC' || code === 'DC' ? 'card' : code;
  return PAYU_RESPONSE_TO_GENERIC_METHOD[cardCode] ?? cardCode;
}

export type PayuApplyResult =
  | {
      readonly state: 'pending' | 'done';
      readonly provider_reference: string | null;
      readonly payment_method_code: string | null;
    }
  | {
      readonly state: 'error';
      readonly provider_reference: string | null;
      readonly payment_method_code: string | null;
      /** The PayU status, the "%(code)s" of the error message. */
      readonly error_code: string;
      /** error_Message, the "%(explanation)s" of the error message. */
      readonly error_explanation: string | null;
    }
  | {
      readonly state: 'unknown';
      readonly provider_reference: string | null;
      readonly payment_method_code: string | null;
      readonly unknown_status: string;
    };

function payuStateForStatus(status: string): PayuPaymentState | null {
  for (const state of Object.keys(PAYU_PAYMENT_STATUS_MAPPING) as PayuPaymentState[]) {
    const statuses: readonly string[] = PAYU_PAYMENT_STATUS_MAPPING[state];
    if (statuses.includes(status)) {
      return state;
    }
  }
  return null;
}

/**
 * `_apply_updates` (payment_transaction.py:69-108) as a decision: the
 * provider reference, the mapped payment method code and which state Odoo
 * would set. The caller performs the writes and resolves the method code to
 * a payment.method, keeping the current one when there is no match.
 */
export function applyPayuPaymentData(
  paymentData: PayuCallbackData & { readonly status: string },
): PayuApplyResult {
  const providerReference =
    paymentData.mihpayid === null || paymentData.mihpayid === undefined
      ? null
      : String(paymentData.mihpayid);
  const paymentMethodCode = mapPayuPaymentMethodCode(paymentData.mode);
  const state = payuStateForStatus(paymentData.status);
  if (state === 'pending' || state === 'done') {
    return {
      state,
      provider_reference: providerReference,
      payment_method_code: paymentMethodCode,
    };
  }
  if (state === 'error') {
    const explanation = paymentData.error_Message;
    return {
      state: 'error',
      provider_reference: providerReference,
      payment_method_code: paymentMethodCode,
      error_code: paymentData.status,
      error_explanation:
        explanation === null || explanation === undefined ? null : String(explanation),
    };
  }
  return {
    state: 'unknown',
    provider_reference: providerReference,
    payment_method_code: paymentMethodCode,
    unknown_status: paymentData.status,
  };
}
