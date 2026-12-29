// Odoo 20 source: models/pos_payment_method.py proxy_adyen_request
import {
  getExpectedPaymentRequest,
  getExpectedReversalRequest,
  isValidAcquirerData,
  isValidAdyenRequestData,
  parseAcquirerData,
} from './request';
import {
  getExpectedAdjustData,
  getExpectedCancelData,
  getExpectedCaptureData,
  getExpectedPaymentStatusData,
} from './request.extra';

export type ProxyOperation = 'terminal_request' | 'payment_status' | 'adjust' | 'capture';

export interface ProxyValidationInput {
  readonly data: unknown;
  readonly operation?: ProxyOperation;
  readonly adyenTerminalIdentifier: string;
  readonly adyenMerchantAccount?: string | null;
}

export type ProxyRequestKind =
  | 'capture'
  | 'adjust'
  | 'cancel'
  | 'payment_status'
  | 'reversal'
  | 'payment_with_acquirer_data'
  | 'payment_without_acquirer_data';

/**
 * Whether proxy_adyen_request should clear the buffered latest response.
 * Odoo clears only when it is a payment request (MessageCategory Payment and
 * PaymentRequest present in SaleToPOIRequest).
 */
export function shouldClearLatestAdyenResponse(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const root = data as Record<string, unknown>;
  const sale = root['SaleToPOIRequest'];
  if (typeof sale !== 'object' || sale === null) return false;
  const saleObj = sale as Record<string, unknown>;
  const header = saleObj['MessageHeader'];
  if (typeof header !== 'object' || header === null) return false;
  const headerObj = header as Record<string, unknown>;
  return headerObj['MessageCategory'] === 'Payment' && 'PaymentRequest' in saleObj;
}

/**
 * Classify a proxy request against Odoo's whitelist. Returns the matched kind,
 * or null when the request is invalid and must be rejected with UserError.
 */
export function classifyProxyAdyenRequest(input: ProxyValidationInput): ProxyRequestKind | null {
  const { data, adyenTerminalIdentifier, adyenMerchantAccount } = input;
  if (!data) return null;
  const operation = input.operation ?? 'terminal_request';
  const merchant = adyenMerchantAccount ?? null;

  const isCaptureData =
    operation === 'capture' &&
    merchant !== null &&
    isValidAdyenRequestData(data, getExpectedCaptureData(merchant));
  if (isCaptureData) return 'capture';

  const isAdjustData =
    operation === 'adjust' &&
    merchant !== null &&
    isValidAdyenRequestData(data, getExpectedAdjustData(merchant));
  if (isAdjustData) return 'adjust';

  const isCancelData =
    operation === 'terminal_request' &&
    isValidAdyenRequestData(data, getExpectedCancelData(adyenTerminalIdentifier));
  if (isCancelData) return 'cancel';

  const isPaymentStatusData =
    operation === 'payment_status' &&
    isValidAdyenRequestData(data, getExpectedPaymentStatusData(adyenTerminalIdentifier));
  if (isPaymentStatusData) return 'payment_status';

  const isReversalData =
    operation === 'terminal_request' &&
    isValidAdyenRequestData(data, getExpectedReversalRequest(adyenTerminalIdentifier));
  if (isReversalData) return 'reversal';

  let isPaymentRequestWithAcquirerData =
    operation === 'terminal_request' &&
    isValidAdyenRequestData(data, getExpectedPaymentRequest(true, adyenTerminalIdentifier));
  if (isPaymentRequestWithAcquirerData) {
    const root = data as {
      SaleToPOIRequest: { PaymentRequest: { SaleData: { SaleToAcquirerData: string } } };
    };
    const acquirerData = root.SaleToPOIRequest.PaymentRequest.SaleData.SaleToAcquirerData;
    const parsed = parseAcquirerData(acquirerData);
    isPaymentRequestWithAcquirerData = isValidAcquirerData(parsed);
  }
  if (isPaymentRequestWithAcquirerData) return 'payment_with_acquirer_data';

  const isPaymentRequestWithoutAcquirerData =
    operation === 'terminal_request' &&
    isValidAdyenRequestData(data, getExpectedPaymentRequest(false, adyenTerminalIdentifier));
  if (isPaymentRequestWithoutAcquirerData) return 'payment_without_acquirer_data';

  return null;
}

/** Convenience boolean for callers that only need accept/reject. */
export function isAllowedProxyAdyenRequest(input: ProxyValidationInput): boolean {
  return classifyProxyAdyenRequest(input) !== null;
}

/**
 * Whether the request kind needs HMAC metadata injected into SaleToAcquirerData.
 * Source: proxy_adyen_request - payment/reversal branches inject metadata.pos_hmac.
 */
export function requestKindNeedsHmacMetadata(kind: ProxyRequestKind): boolean {
  return (
    kind === 'payment_with_acquirer_data' ||
    kind === 'payment_without_acquirer_data' ||
    kind === 'reversal'
  );
}

/** The request name key (PaymentRequest/ReversalRequest) for HMAC injection. */
export function requestNameForKind(
  kind: ProxyRequestKind,
): 'PaymentRequest' | 'ReversalRequest' | null {
  if (kind === 'reversal') return 'ReversalRequest';
  if (kind === 'payment_with_acquirer_data' || kind === 'payment_without_acquirer_data')
    return 'PaymentRequest';
  return null;
}
