// Odoo 20 source:
// - odoo-old/addons/pos_adyen/models/pos_payment_method.py
// - odoo-old/addons/pos_adyen/models/pos_payment.py

export const UNPREDICTABLE_ADYEN_DATA: unique symbol = Symbol('UNPREDICTABLE_ADYEN_DATA');
export type Unpredictable = typeof UNPREDICTABLE_ADYEN_DATA;

/** Shape expected by _is_valid_adyen_request_data (dicts, literals, or UNPREDICTABLE). */
export type ExpectedAdyenValue =
  | Unpredictable
  | string
  | number
  | boolean
  | null
  | readonly unknown[]
  | { readonly [key: string]: ExpectedAdyenValue };

/**
 * _is_valid_adyen_request_data(provided_data, expected_data)
 * - provided must be a plain object with exactly the same key set
 * - UNPREDICTABLE_ADYEN_DATA accepts any value
 * - nested dicts are validated recursively
 * - other values must compare strictly (===)
 */
export function isValidAdyenRequestData(
  providedData: unknown,
  expectedData: ExpectedAdyenValue,
): boolean {
  if (expectedData === UNPREDICTABLE_ADYEN_DATA) return true;
  if (Array.isArray(expectedData)) {
    if (!Array.isArray(providedData)) return false;
    if (providedData.length !== expectedData.length) return false;
    for (let i = 0; i < expectedData.length; i++) {
      if (!isValidAdyenRequestData(providedData[i], expectedData[i] as ExpectedAdyenValue)) return false;
    }
    return true;
  }
  if (typeof expectedData !== 'object' || expectedData === null) {
    return providedData === expectedData;
  }
  if (typeof providedData !== 'object' || providedData === null || Array.isArray(providedData)) {
    return false;
  }
  const provided = providedData as Record<string, unknown>;
  const expected = expectedData as Record<string, ExpectedAdyenValue>;
  const providedKeys = Object.keys(provided);
  const expectedKeys = Object.keys(expected);
  if (providedKeys.length !== expectedKeys.length) return false;
  for (const key of expectedKeys) {
    if (!Object.prototype.hasOwnProperty.call(provided, key)) return false;
  }
  for (const key of expectedKeys) {
    if (!isValidAdyenRequestData(provided[key], expected[key])) return false;
  }
  return true;
}

/** _get_expected_message_header(expected_message_category) */
export function getExpectedMessageHeader(
  expectedMessageCategory: string,
  adyenTerminalIdentifier: string,
): Record<string, ExpectedAdyenValue> {
  return {
    ProtocolVersion: '3.0',
    MessageClass: 'Service',
    MessageType: 'Request',
    MessageCategory: expectedMessageCategory,
    SaleID: UNPREDICTABLE_ADYEN_DATA,
    ServiceID: UNPREDICTABLE_ADYEN_DATA,
    POIID: adyenTerminalIdentifier,
  };
}

/** _get_expected_payment_request(with_acquirer_data) */
export function getExpectedPaymentRequest(
  withAcquirerData: boolean,
  adyenTerminalIdentifier: string,
): Record<string, ExpectedAdyenValue> {
  const saleData: Record<string, ExpectedAdyenValue> = {
    SaleTransactionID: {
      TransactionID: UNPREDICTABLE_ADYEN_DATA,
      TimeStamp: UNPREDICTABLE_ADYEN_DATA,
    },
  };
  if (withAcquirerData) {
    saleData.SaleToAcquirerData = UNPREDICTABLE_ADYEN_DATA;
  }
  return {
    SaleToPOIRequest: {
      MessageHeader: getExpectedMessageHeader('Payment', adyenTerminalIdentifier),
      PaymentRequest: {
        SaleData: saleData,
        PaymentTransaction: {
          AmountsReq: {
            Currency: UNPREDICTABLE_ADYEN_DATA,
            RequestedAmount: UNPREDICTABLE_ADYEN_DATA,
          },
        },
      },
    },
  };
}

/** _get_expected_reversal_request() */
export function getExpectedReversalRequest(
  adyenTerminalIdentifier: string,
): Record<string, ExpectedAdyenValue> {
  return {
    SaleToPOIRequest: {
      MessageHeader: getExpectedMessageHeader('Reversal', adyenTerminalIdentifier),
      ReversalRequest: {
        ReversalReason: 'MerchantCancel',
        ReversedAmount: UNPREDICTABLE_ADYEN_DATA,
        OriginalPOITransaction: {
          POITransactionID: {
            TransactionID: UNPREDICTABLE_ADYEN_DATA,
            TimeStamp: UNPREDICTABLE_ADYEN_DATA,
          },
        },
        SaleData: {
          SaleToAcquirerData: UNPREDICTABLE_ADYEN_DATA,
          SaleTransactionID: {
            TransactionID: UNPREDICTABLE_ADYEN_DATA,
            TimeStamp: UNPREDICTABLE_ADYEN_DATA,
          },
        },
      },
    },
  };
}

/** _get_valid_acquirer_data() */
export function getValidAcquirerData(): Record<string, ExpectedAdyenValue> {
  return {
    tenderOption: 'AskGratuity',
    authorisationType: 'PreAuth',
  };
}

/** Parse a query-string-like SaleToAcquirerData into key -> values[]. */
export function parseAcquirerData(data: string): Record<string, string[]> {
  const params = new URLSearchParams(data);
  const out: Record<string, string[]> = {};
  for (const key of params.keys()) {
    out[key] = params.getAll(key);
  }
  return out;
}

/**
 * Validate parsed acquirer data against _get_valid_acquirer_data() rules.
 * - no more keys than valid
 * - each key has exactly 1 value
 * - UNPREDICTABLE values accepted; otherwise must equal
 */
export function isValidAcquirerData(parsed: Record<string, string[]>): boolean {
  const valid = getValidAcquirerData();
  const validKeys = Object.keys(valid);
  const parsedKeys = Object.keys(parsed);
  if (parsedKeys.length > validKeys.length) return false;
  for (const key of parsedKeys) {
    const values = parsed[key];
    if (!values || values.length !== 1) return false;
    const value = values[0];
    const validValue = valid[key];
    if (validValue === UNPREDICTABLE_ADYEN_DATA) continue;
    if (value !== validValue) return false;
  }
  return true;
}

/**
 * Build the HMAC message tuple used by pos_adyen.
 * Source: _get_hmac(sale_id, service_id, poi_id, sale_transaction_id)
 * The actual HMAC computation depends on Odoo's DB secret and is out of scope.
 */
export function getHmacMessage(
  saleId: string,
  serviceId: string,
  poiId: string,
  saleTransactionId: string,
): readonly [string, string, string, string] {
  return [saleId, serviceId, poiId, saleTransactionId] as const;
}

/**
 * Append metadata.pos_hmac=<hmac> to SaleToAcquirerData as Odoo does.
 * Source: proxy_adyen_request (payment/reversal branch).
 */
export function appendHmacMetadata(acquirerData: string | undefined, hmac: string): string {
  const metadata = 'metadata.pos_hmac=' + hmac;
  return acquirerData ? acquirerData + '&' + metadata : metadata;
}

/**
 * Extract pos_hmac from an unparsed AdditionalResponse query string.
 * Source: controllers/main.py _get_additional_data_from_unparsed/_from_parsed
 */
export function getAdditionalDataFromUnparsed(
  adyenAdditionalResponse: string,
  dataKey: string,
): string | null {
  const parsed = parseAcquirerData(adyenAdditionalResponse);
  return getAdditionalDataFromParsed(parsed, dataKey);
}

export function getAdditionalDataFromParsed(
  parsed: Record<string, string[]>,
  dataKey: string,
): string | null {
  const values = parsed[dataKey];
  return values && values.length === 1 ? values[0] : null;
}

/** Remove the metadata.pos_hmac entry from AdditionalResponse (controller sanitization). */
export function stripHmacFromAdditionalResponse(adyenAdditionalResponse: string, posHmac: string): string {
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
export function getExpectedCaptureData(merchantAccount: string): Record<string, ExpectedAdyenValue> {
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
