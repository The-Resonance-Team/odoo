// Pure ports of payment_toss_payments/static/src/interactions/payment_form.js.
// The PaymentForm patch, the DOM, the Toss Payments SDK, the modal and the
// error dialog stay with the caller; these functions decide the values.
//
// Source: odoo-old/addons/payment_toss_payments/static/src/interactions/payment_form.js
//   _prepareInlineForm  :25-33  (forces the direct flow)
//   _processDirectFlow  :48-96  (payment details and optional customer phone)
//   sanitizeKoreanPhoneNumber :106-123

import { PROVIDER_CODE } from './const';
import { getTossPaymentMethodCode } from './provider';

/** The direct payment flow forced for Toss Payments (`_prepareInlineForm`, :25-33). */
export function getPaymentFlow(providerCode: string, fallbackFlow: string): string {
  return providerCode === PROVIDER_CODE ? 'direct' : fallbackFlow;
}

/** The inline form values parsed from the radio dataset (`_processDirectFlow`, :56-60). */
export interface TossInlineFormDataset {
  readonly client_key: string | null;
  readonly toss_payments_pm_code: string;
}

/**
 * The `JSON.parse(radio.dataset['tossPaymentsInlineFormValues'])` step
 * (:56-60) of the frontend, the counterpart of
 * `_toss_payments_get_inline_form_values`.
 */
export function parseInlineFormValues(datasetJson: string): TossInlineFormDataset {
  const values = JSON.parse(datasetJson) as {
    client_key?: string | null;
    toss_payments_pm_code?: string;
  };
  return {
    client_key: values.client_key ?? null,
    toss_payments_pm_code: values.toss_payments_pm_code ?? '',
  };
}

/** The values the payment window request is built from (`_processDirectFlow`, :63-84). */
export interface TossPaymentDetailsInput {
  readonly paymentMethodCode: string;
  /** `processingValues.amount`. */
  readonly amount: number;
  /** `processingValues.reference`. */
  readonly reference: string;
  /** `processingValues.order_name`. */
  readonly orderName: string;
  /** `processingValues.success_url`. */
  readonly successUrl: string;
  /** `processingValues.fail_url`. */
  readonly failUrl: string;
  /** `processingValues.partner_name` (already defaulted to ""). */
  readonly partnerName: string;
  /** `processingValues.partner_email` (already defaulted to ""). */
  readonly partnerEmail: string;
  /** `processingValues.partner_phone`. */
  readonly partnerPhone: string | null;
}

/** The object passed to `payment.requestPayment` (:63-84). */
export interface TossPaymentDetails {
  readonly method: string;
  readonly amount: { readonly currency: 'KRW'; readonly value: number };
  readonly orderId: string;
  readonly orderName: string;
  readonly successUrl: string;
  readonly failUrl: string;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly customerMobilePhone?: string;
}

/**
 * `_processDirectFlow` details object (:63-84): the Toss method code, the
 * KRW amount, the order and return URLs and the partner fields. The customer
 * phone is only added when it survives the Korean phone sanitizer; the SDK
 * rejects invalid numbers.
 */
export function buildPaymentDetails(input: TossPaymentDetailsInput): TossPaymentDetails {
  const details: TossPaymentDetails = {
    method: getTossPaymentMethodCode(input.paymentMethodCode),
    amount: { currency: 'KRW', value: input.amount },
    orderId: input.reference,
    orderName: input.orderName,
    successUrl: input.successUrl,
    failUrl: input.failUrl,
    customerName: input.partnerName,
    customerEmail: input.partnerEmail,
  };
  const phone = sanitizeKoreanPhoneNumber(input.partnerPhone);
  if (phone) {
    return { ...details, customerMobilePhone: phone };
  }
  return details;
}

/** Korean mobile and landline numbers, as the SDK accepts them (:114-117). */
const KOREAN_PHONE_REGEX = /^(01[016789]{1}|02|0[3-9]{1}[0-9]{1})[0-9]{3,4}[0-9]{4}$/;

/**
 * `sanitizeKoreanPhoneNumber` (:106-123): strip hyphens and whitespace, turn
 * the +82 country code into a leading 0, then keep the number only when it
 * matches a Korean mobile or landline pattern; otherwise return "".
 */
export function sanitizeKoreanPhoneNumber(phoneNumber: string | null | undefined): string {
  if (!phoneNumber) {
    return '';
  }

  let sanitized = phoneNumber.replace(/[-\s]/g, '');
  if (sanitized.startsWith('+82')) {
    sanitized = `0${sanitized.substring(3)}`;
  }

  return KOREAN_PHONE_REGEX.test(sanitized) ? sanitized : '';
}

/** The two error dialog branches of `_processDirectFlow` (:87-95). */
export type PaymentErrorKind = 'user-cancel' | 'failed';

/**
 * `_processDirectFlow` error handling (:87-95): a USER_CANCEL error means
 * the customer closed the window ("Payment not completed"), anything else is a
 * processing failure ("Payment processing failed"). The titles are translated
 * with `_t` by the caller.
 */
export function classifyPaymentError(errorCode: string | null | undefined): PaymentErrorKind {
  return errorCode === 'USER_CANCEL' ? 'user-cancel' : 'failed';
}
