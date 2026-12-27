// Pure ports of Odoo 20 pos_razorpay response normalization and status
// decisions (odoo-old/addons/pos_razorpay/models/pos_payment_method.py,
// razorpay_pos_request.py, and the JS payment interface, pinned 67611077d3ee).

import type {
  RazorpayAuthorizedStatus,
  RazorpayCancelErrorResult,
  RazorpayErrorResult,
  RazorpayFailedStatus,
  RazorpayPaymentSuccess,
  RazorpayPendingStatus,
  RazorpayRefundSuccess,
  RazorpayVoidOrRefundedStatus,
} from './types';

export const RAZORPAY_DEFAULT_PAYMENT_ERROR =
  'Razorpay POS payment request expected errorCode not found in the response';
export const RAZORPAY_DEFAULT_STATUS_ERROR =
  'Razorpay POS payment status request expected errorCode not found in the response';
export const RAZORPAY_DEFAULT_CANCEL_ERROR =
  'Razorpay POS payment cancel request expected errorCode not found in the response';
export const RAZORPAY_DEFAULT_REFUND_ERROR =
  'The Razorpay POS refund request has encountered an unexpected error code.';
export const RAZORPAY_CANCEL_SUCCESS_MESSAGE =
  'Razorpay POS transaction canceled successfully';
export const RAZORPAY_TXN_FAILED_MESSAGE = 'Razorpay POS transaction failed';
export const RAZORPAY_DECODE_ERROR_MESSAGE = 'Cannot decode Razorpay POS response';

export type RawRazorpayResponse = Readonly<Record<string, unknown>>;

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isSuccess(response: RawRazorpayResponse): boolean {
  return response['success'] === true && !response['errorCode'];
}

/**
 * razorpay_make_payment_request (pos_payment_method.py:64-84): on success
 * return the p2pRequestId as a string; otherwise return the response error or a
 * default message.
 */
export function normalizeRazorpayPaymentResponse(
  response: RawRazorpayResponse,
): RazorpayPaymentSuccess | RazorpayErrorResult {
  if (isSuccess(response)) {
    return { success: true, p2pRequestId: String(response['p2pRequestId'] ?? '') };
  }
  const error = asString(response['errorMessage']) || RAZORPAY_DEFAULT_PAYMENT_ERROR;
  return { error };
}

/**
 * razorpay_fetch_payment_status (pos_payment_method.py:86-128): the pure
 * status mapping. AUTHORIZED+P2P_DEVICE_TXN_DONE returns the full payment
 * payload. VOIDED/AUTHORIZED_REFUNDED+P2P_DEVICE_TXN_DONE returns status and
 * settlementStatus. FAILED or P2P_DEVICE_CANCELED returns an error plus the
 * message code. P2P_DEVICE_RECEIVED/SENT/P2P_STATUS_QUEUED return a pending
 * status named by the last token.
 */
export function normalizeRazorpayStatusResponse(
  response: RawRazorpayResponse,
):
  | RazorpayAuthorizedStatus
  | RazorpayVoidOrRefundedStatus
  | RazorpayPendingStatus
  | RazorpayFailedStatus
  | RazorpayErrorResult {
  if (isSuccess(response)) {
    const paymentStatus = asString(response['status']);
    const paymentMessageCode = asString(response['messageCode']);
    if (paymentStatus === 'AUTHORIZED' && paymentMessageCode === 'P2P_DEVICE_TXN_DONE') {
      return {
        status: paymentStatus,
        authCode: asString(response['authCode']),
        cardLastFourDigit: asString(response['cardLastFourDigit']),
        externalRefNumber: asString(response['externalRefNumber']),
        reverseReferenceNumber: asString(response['reverseReferenceNumber']),
        txnId: asString(response['txnId']),
        paymentMode: asString(response['paymentMode']),
        paymentCardType: asString(response['paymentCardType']),
        paymentCardBrand: asString(response['paymentCardBrand']),
        nameOnCard: asString(response['nameOnCard']),
        acquirerCode: asString(response['acquirerCode']),
        createdTime: asNumber(response['createdTime']),
        p2pRequestId: asString(response['p2pRequestId']),
        settlementStatus: asString(response['settlementStatus']),
      };
    }
    if (
      (paymentStatus === 'VOIDED' || paymentStatus === 'AUTHORIZED_REFUNDED') &&
      paymentMessageCode === 'P2P_DEVICE_TXN_DONE'
    ) {
      return {
        status: paymentStatus,
        settlementStatus: asString(response['settlementStatus']),
      };
    }
    if (paymentStatus === 'FAILED' || paymentMessageCode === 'P2P_DEVICE_CANCELED') {
      return {
        error: String(response['message'] ?? RAZORPAY_TXN_FAILED_MESSAGE),
        payment_messageCode: paymentMessageCode,
      };
    }
    if (
      paymentMessageCode === 'P2P_DEVICE_RECEIVED' ||
      paymentMessageCode === 'P2P_DEVICE_SENT' ||
      paymentMessageCode === 'P2P_STATUS_QUEUED'
    ) {
      const parts = paymentMessageCode.split('_');
      return { status: parts[parts.length - 1] ?? paymentMessageCode };
    }
  }
  const error = asString(response['errorMessage']) || RAZORPAY_DEFAULT_STATUS_ERROR;
  return { error };
}

/**
 * razorpay_cancel_payment_request (pos_payment_method.py:130-139): Odoo reports
 * a successful cancel as an error payload carrying the success message; an API
 * error is returned as errorMessage.
 */
export function normalizeRazorpayCancelResponse(
  response: RawRazorpayResponse,
): RazorpayErrorResult | RazorpayCancelErrorResult {
  if (isSuccess(response)) {
    return { error: RAZORPAY_CANCEL_SUCCESS_MESSAGE };
  }
  const errorMessage = asString(response['errorMessage']) || RAZORPAY_DEFAULT_CANCEL_ERROR;
  return { errorMessage };
}

/**
 * razorpay_make_refund_request (pos_payment_method.py:24-62): on success return
 * the refund payload fields. On error return the error message.
 */
export function normalizeRazorpayRefundResponse(
  response: RawRazorpayResponse,
): RazorpayRefundSuccess | RazorpayErrorResult {
  if (isSuccess(response)) {
    return {
      status: asString(response['status']),
      authCode: asString(response['authCode']),
      cardLastFourDigit: asString(response['cardLastFourDigit']),
      externalRefNumber: asString(response['externalRefNumber']),
      reverseReferenceNumber: asString(response['reverseReferenceNumber']),
      txnId: asString(response['txnId']),
      paymentMode: asString(response['paymentMode']),
      paymentCardType: asString(response['paymentCardType']),
      paymentCardBrand: asString(response['paymentCardBrand']),
      nameOnCard: asString(response['nameOnCard']),
      acquirerCode: asString(response['acquirerCode']),
      postingDate: asNumber(response['postingDate']),
    };
  }
  const error = asString(response['errorMessage']) || RAZORPAY_DEFAULT_REFUND_ERROR;
  return { error };
}

/**
 * _call_razorpay error mapping (razorpay_pos_request.py:42-50): request
 * exceptions surface as errorMessage with the exception string; JSON decode
 * failures surface the fixed decode message.
 */
export function mapRazorpayTransportError(
  kind: 'request' | 'decode',
  message: string,
): RazorpayErrorResult & { readonly errorMessage: string } {
  if (kind === 'decode') {
    return { error: RAZORPAY_DECODE_ERROR_MESSAGE, errorMessage: RAZORPAY_DECODE_ERROR_MESSAGE };
  }
  return { error: message, errorMessage: message };
}
