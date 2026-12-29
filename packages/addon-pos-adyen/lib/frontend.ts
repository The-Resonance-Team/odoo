// Odoo 20 source: odoo-old/addons/pos_adyen/static/src/app/utils/payment/payment_adyen.js
// Pure request/response decisions extracted from the POS frontend. Network I/O,
// timers, UI dialogs, bus handling and Luxon clock access are out of scope.

import { ADYEN_AUTHORISATION_TYPE_PREAUTH, ADYEN_TENDER_OPTION_ASK_GRATUITY } from './const';
import { parseAdyenTransactionId } from './notification';

export interface AdyenMessageHeaderInput {
  readonly saleId: string;
  readonly serviceId: string;
  readonly poiid: string;
}

/** _adyenCommonMessageHeader(): protocol 3.0, MessageClass Service, MessageType Request. */
export function buildAdyenCommonMessageHeader(input: AdyenMessageHeaderInput): {
  readonly ProtocolVersion: '3.0';
  readonly MessageClass: 'Service';
  readonly MessageType: 'Request';
  readonly SaleID: string;
  readonly ServiceID: string;
  readonly POIID: string;
} {
  return {
    ProtocolVersion: '3.0',
    MessageClass: 'Service',
    MessageType: 'Request',
    SaleID: input.saleId,
    ServiceID: input.serviceId,
    POIID: input.poiid,
  };
}

/** Service id increments by 1 per call (Math.floor(Math.random() * ...) % 10000000 + 1). */
export function nextServiceId(_previous: number): number {
  return (Math.floor(Math.random() * (10_000_000 - 1 - 0 + 1)) % 10_000_000) + 1;
}

/** Deterministic variant for tests. */
export function nextServiceIdFromRandom(random: number): number {
  return (Math.floor(random * (10_000_000 - 1 - 0 + 1)) % 10_000_000) + 1;
}

/** Build SaleToAcquirerData string for a payment request. */
export function buildSaleToAcquirerData(input: { readonly askCustomerForTip: boolean }): string {
  return input.askCustomerForTip
    ? `tenderOption=${ADYEN_TENDER_OPTION_ASK_GRATUITY}&authorisationType=${ADYEN_AUTHORISATION_TYPE_PREAUTH}`
    : `authorisationType=${ADYEN_AUTHORISATION_TYPE_PREAUTH}`;
}

export interface PaymentRequestInput {
  readonly saleId: string;
  readonly serviceId: string;
  readonly poiid: string;
  readonly orderUuid: string;
  readonly sessionId: number | string;
  readonly timestamp: string;
  readonly currencyName: string;
  readonly amount: number;
  readonly askCustomerForTip: boolean;
}

/** _adyenPayData() shape (pure data only). */
export function buildPaymentRequestData(input: PaymentRequestInput): Record<string, unknown> {
  return {
    SaleToPOIRequest: {
      MessageHeader: {
        ...buildAdyenCommonMessageHeader({
          saleId: input.saleId,
          serviceId: input.serviceId,
          poiid: input.poiid,
        }),
        MessageCategory: 'Payment',
      },
      PaymentRequest: {
        SaleData: {
          SaleToAcquirerData: buildSaleToAcquirerData({
            askCustomerForTip: input.askCustomerForTip,
          }),
          SaleTransactionID: {
            TransactionID: `${input.orderUuid}--${input.sessionId}`,
            TimeStamp: input.timestamp,
          },
        },
        PaymentTransaction: {
          AmountsReq: {
            Currency: input.currencyName,
            RequestedAmount: input.amount,
          },
        },
      },
    },
  };
}

export interface ReversalRequestInput {
  readonly saleId: string;
  readonly serviceId: string;
  readonly poiid: string;
  readonly orderUuid: string;
  readonly sessionId: number | string;
  readonly timestamp: string;
  readonly currencyName: string;
  readonly amount: number;
  readonly refundTransactionId: string;
  readonly refundTransactionTimestamp: string;
}

/** _adyenReversalData() shape. */
export function buildReversalRequestData(input: ReversalRequestInput): Record<string, unknown> {
  return {
    SaleToPOIRequest: {
      MessageHeader: {
        ...buildAdyenCommonMessageHeader({
          saleId: input.saleId,
          serviceId: input.serviceId,
          poiid: input.poiid,
        }),
        MessageCategory: 'Reversal',
      },
      ReversalRequest: {
        ReversalReason: 'MerchantCancel',
        ReversedAmount: Math.abs(input.amount),
        OriginalPOITransaction: {
          POITransactionID: {
            TransactionID: input.refundTransactionId,
            TimeStamp: input.refundTransactionTimestamp,
          },
        },
        SaleData: {
          SaleToAcquirerData: `currency=${input.currencyName}`,
          SaleTransactionID: {
            TransactionID: `${input.orderUuid}--${input.sessionId}`,
            TimeStamp: input.timestamp,
          },
        },
      },
    },
  };
}

export interface CancelRequestInput {
  readonly saleId: string;
  readonly serviceId: string;
  readonly poiid: string;
  readonly previousServiceId: string;
}

/** _adyenCancel() payload. */
export function buildCancelRequestData(input: CancelRequestInput): Record<string, unknown> {
  return {
    SaleToPOIRequest: {
      MessageHeader: {
        ...buildAdyenCommonMessageHeader({
          saleId: input.saleId,
          serviceId: input.serviceId,
          poiid: input.poiid,
        }),
        MessageCategory: 'Abort',
      },
      AbortRequest: {
        AbortReason: 'MerchantAbort',
        MessageReference: {
          MessageCategory: 'Payment',
          SaleID: input.saleId,
          ServiceID: input.previousServiceId,
        },
      },
    },
  };
}

export interface PaymentStatusRequestInput {
  readonly saleId: string;
  readonly serviceId: string;
  readonly poiid: string;
  readonly paymentServiceId: string;
  readonly isRefund: boolean;
}

/** _adyenCheckPaymentStatus() payload. */
export function buildPaymentStatusRequestData(
  input: PaymentStatusRequestInput,
): Record<string, unknown> {
  return {
    SaleToPOIRequest: {
      MessageHeader: {
        ...buildAdyenCommonMessageHeader({
          saleId: input.saleId,
          serviceId: input.serviceId,
          poiid: input.poiid,
        }),
        MessageCategory: 'TransactionStatus',
      },
      TransactionStatusRequest: {
        ReceiptReprintFlag: true,
        DocumentQualifier: ['CustomerReceipt', 'CashierReceipt'],
        MessageReference: {
          SaleID: input.saleId,
          ServiceID: input.paymentServiceId,
          MessageCategory: input.isRefund ? 'Reversal' : 'Payment',
        },
      },
    },
  };
}

/** isPaymentSuccessful(header, response, line): ServiceID match and Result Success. */
export function isPaymentSuccessful(input: {
  readonly headerServiceId: unknown;
  readonly lineTerminalServiceId: unknown;
  readonly responseResult: unknown;
}): boolean {
  return (
    input.headerServiceId === input.lineTerminalServiceId && input.responseResult === 'Success'
  );
}

/**
 * _adyenFindPaymentLine() matching decision (pure):
 * - header POIID must match terminal identifier
 * - transaction id must parse to an order uuid
 * - caller resolves order by uuid and finds a pending line with same service id
 */
export function canMatchAdyenPaymentLine(input: {
  readonly headerPoiid: unknown;
  readonly terminalIdentifier: string;
  readonly transactionId: unknown;
}): { readonly orderUuid: string } | null {
  if (input.headerPoiid !== input.terminalIdentifier) return null;
  const parsed = parseAdyenTransactionId(input.transactionId);
  if (!parsed) return null;
  return { orderUuid: parsed.orderUuid };
}

/** Which response field holds the payment/reversal result. */
export function paymentResponseField(
  body: Record<string, unknown>,
): 'PaymentResponse' | 'ReversalResponse' | null {
  if ('PaymentResponse' in body) return 'PaymentResponse';
  if ('ReversalResponse' in body) return 'ReversalResponse';
  return null;
}
