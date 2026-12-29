import { UNPREDICTABLE_ADYEN_DATA, ExpectedAdyenValue, getExpectedMessageHeader } from './request';

/** Remove the metadata.pos_hmac entry from AdditionalResponse (controller sanitization). */
export function stripHmacFromAdditionalResponse(
  adyenAdditionalResponse: string,
  posHmac: string,
): string {
  const raw = 'metadata.pos_hmac=' + posHmac;
  return adyenAdditionalResponse.replace('&' + raw, '').replace(raw, '');
}

/**
 * Build capture payload.
 * Source: models/pos_payment.py _adyen_capture
 */
export interface CaptureInput {
  readonly transactionId: string;
  readonly amount: number;
  readonly decimalPlaces: number;
  readonly currencyName: string;
  readonly merchantAccount: string;
}

export function buildCapturePayload(input: CaptureInput): {
  readonly originalReference: string;
  readonly modificationAmount: { readonly value: number; readonly currency: string };
  readonly merchantAccount: string;
} {
  return {
    originalReference: input.transactionId,
    modificationAmount: {
      value: Math.trunc(input.amount * 10 ** input.decimalPlaces),
      currency: input.currencyName,
    },
    merchantAccount: input.merchantAccount,
  };
}

/** Expected schema for adjust requests (proxy_adyen_request). */
export function getExpectedAdjustData(merchantAccount: string): Record<string, ExpectedAdyenValue> {
  return {
    originalReference: UNPREDICTABLE_ADYEN_DATA,
    modificationAmount: {
      value: UNPREDICTABLE_ADYEN_DATA,
      currency: UNPREDICTABLE_ADYEN_DATA,
    },
    merchantAccount,
    additionalData: { industryUsage: 'DelayedCharge' },
  };
}

/** Expected schema for capture requests (proxy_adyen_request). */
export function getExpectedCaptureData(
  merchantAccount: string,
): Record<string, ExpectedAdyenValue> {
  return {
    originalReference: UNPREDICTABLE_ADYEN_DATA,
    modificationAmount: {
      value: UNPREDICTABLE_ADYEN_DATA,
      currency: UNPREDICTABLE_ADYEN_DATA,
    },
    merchantAccount,
  };
}

/** Expected schema for cancel/abort terminal request. */
export function getExpectedCancelData(
  adyenTerminalIdentifier: string,
): Record<string, ExpectedAdyenValue> {
  return {
    SaleToPOIRequest: {
      MessageHeader: getExpectedMessageHeader('Abort', adyenTerminalIdentifier),
      AbortRequest: {
        AbortReason: 'MerchantAbort',
        MessageReference: {
          MessageCategory: 'Payment',
          SaleID: UNPREDICTABLE_ADYEN_DATA,
          ServiceID: UNPREDICTABLE_ADYEN_DATA,
        },
      },
    },
  };
}

/** Expected schema for payment status request. */
export function getExpectedPaymentStatusData(
  adyenTerminalIdentifier: string,
): Record<string, ExpectedAdyenValue> {
  return {
    SaleToPOIRequest: {
      MessageHeader: getExpectedMessageHeader('TransactionStatus', adyenTerminalIdentifier),
      TransactionStatusRequest: {
        ReceiptReprintFlag: true,
        DocumentQualifier: ['CustomerReceipt', 'CashierReceipt'],
        MessageReference: {
          SaleID: UNPREDICTABLE_ADYEN_DATA,
          ServiceID: UNPREDICTABLE_ADYEN_DATA,
          MessageCategory: UNPREDICTABLE_ADYEN_DATA,
        },
      },
    },
  };
}
