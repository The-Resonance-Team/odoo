import { describe, expect, it } from 'bun:test';

import {
  ALLOWED_ENDPOINTS,
  PINE_LABS_AUTO_CANCEL_DURATION_MIN,
  PINE_LABS_CANCEL_NOTIFICATION,
  PINE_LABS_DEFAULT_ERROR,
  PINE_LABS_INR_ONLY_ERROR,
  PINE_LABS_PROD_URL,
  PINE_LABS_UAT_URL,
  REQUEST_TIMEOUT_SECONDS,
  assertAllowedEndpoint,
  buildCancelPaymentRequest,
  buildFetchPaymentStatusRequest,
  buildMakePaymentRequest,
  buildPineLabsRequest,
  checkPineLabsTerminal,
  getPineLabsUrl,
  isAllowedEndpoint,
  mapCancelPaymentResponse,
  mapFetchPaymentStatusResponse,
  mapMakePaymentResponse,
  pineLabsProviderSelection,
  pineLabsRequestBody,
  resolveAllowedPaymentMode,
  resolveAutoCancelDurationMinutes,
} from '../index';

const method = {
  pineLabsMerchant: 'MERCH',
  pineLabsStore: 'STORE',
  pineLabsClient: 'CLIENT',
  pineLabsSecurityToken: 'SECRET',
  pineLabsAllowedPaymentMode: 'all' as const,
  pineLabsTestMode: false,
};

describe('constants and endpoint validation', () => {
  it('exposes the Odoo constants', () => {
    expect(REQUEST_TIMEOUT_SECONDS).toBe(10);
    expect(PINE_LABS_AUTO_CANCEL_DURATION_MIN).toBe(10);
    expect(ALLOWED_ENDPOINTS).toEqual([
      'UploadBilledTransaction',
      'GetCloudBasedTxnStatus',
      'CancelTransactionForced',
    ]);
  });

  it('accepts only the allowlisted endpoints', () => {
    for (const endpoint of ALLOWED_ENDPOINTS) {
      expect(isAllowedEndpoint(endpoint)).toBe(true);
      expect(() => assertAllowedEndpoint(endpoint)).not.toThrow();
    }
    expect(isAllowedEndpoint('UnknownEndpoint')).toBe(false);
    expect(() => assertAllowedEndpoint('UnknownEndpoint')).toThrow(
      "Invalid endpoint: 'UnknownEndpoint'. Allowed endpoints are: UploadBilledTransaction,GetCloudBasedTxnStatus,CancelTransactionForced",
    );
  });
});

describe('request body and URL building', () => {
  it("maps allowed payment modes like Odoo's dict lookup", () => {
    expect(resolveAllowedPaymentMode('all')).toBe(0);
    expect(resolveAllowedPaymentMode('card')).toBe(1);
    expect(resolveAllowedPaymentMode('upi')).toBe(10);
    expect(resolveAllowedPaymentMode(null)).toBeNull();
    expect(resolveAllowedPaymentMode(undefined)).toBeNull();
    expect(resolveAllowedPaymentMode('unknown')).toBeNull();
  });

  it('falls back to the 10 minute auto-cancel default when config is missing or invalid', () => {
    expect(resolveAutoCancelDurationMinutes(undefined)).toBe(10);
    expect(resolveAutoCancelDurationMinutes(null)).toBe(10);
    expect(resolveAutoCancelDurationMinutes(0)).toBe(10);
    expect(resolveAutoCancelDurationMinutes(-1)).toBe(10);
    expect(resolveAutoCancelDurationMinutes(7.9)).toBe(7);
    expect(resolveAutoCancelDurationMinutes(15)).toBe(15);
  });

  it('builds the base request body and adds payment mode fields only for payment requests', () => {
    expect(pineLabsRequestBody({ paymentMode: false, paymentMethod: method })).toEqual({
      MerchantID: 'MERCH',
      StoreID: 'STORE',
      ClientID: 'CLIENT',
      SecurityToken: 'SECRET',
    });

    expect(
      pineLabsRequestBody({
        paymentMode: true,
        paymentMethod: { ...method, pineLabsAllowedPaymentMode: 'upi' },
        autoCancelDurationMinutes: 15,
      }),
    ).toEqual({
      MerchantID: 'MERCH',
      StoreID: 'STORE',
      ClientID: 'CLIENT',
      SecurityToken: 'SECRET',
      AllowedPaymentMode: 10,
      AutoCancelDurationInMinutes: 15,
    });
  });

  it('keeps a null allowed payment mode when the mode is unset (Odoo sends None)', () => {
    expect(
      pineLabsRequestBody({
        paymentMode: true,
        paymentMethod: { ...method, pineLabsAllowedPaymentMode: null },
        autoCancelDurationMinutes: null,
      }).AllowedPaymentMode,
    ).toBeNull();
  });

  it('selects proxy, UAT or prod URL like _get_pine_labs_url', () => {
    expect(getPineLabsUrl({ proxyEndpoint: 'https://proxy.example/', testMode: true })).toBe(
      'https://proxy.example/',
    );
    expect(getPineLabsUrl({ testMode: true })).toBe(PINE_LABS_UAT_URL);
    expect(getPineLabsUrl({ testMode: false })).toBe(PINE_LABS_PROD_URL);
    expect(getPineLabsUrl({})).toBe(PINE_LABS_PROD_URL);
  });

  it('builds the make-payment request with merged base params and the payment endpoint URL', () => {
    expect(
      buildMakePaymentRequest({
        paymentMethod: method,
        data: { amount: 12300, transactionNumber: '1/uuid/2/INR/123/1', sequenceNumber: 1 },
        autoCancelDurationMinutes: null,
      }),
    ).toEqual({
      url: PINE_LABS_PROD_URL + 'UploadBilledTransaction',
      body: {
        Amount: 12300,
        TransactionNumber: '1/uuid/2/INR/123/1',
        SequenceNumber: 1,
        MerchantID: 'MERCH',
        StoreID: 'STORE',
        ClientID: 'CLIENT',
        SecurityToken: 'SECRET',
        AllowedPaymentMode: 0,
        AutoCancelDurationInMinutes: 10,
      },
    });
  });

  it('builds status and cancel requests without payment-mode fields', () => {
    expect(
      buildFetchPaymentStatusRequest({
        paymentMethod: { ...method, pineLabsTestMode: true },
        data: { plutusTransactionReferenceID: 999 },
      }),
    ).toEqual({
      url: PINE_LABS_UAT_URL + 'GetCloudBasedTxnStatus',
      body: {
        PlutusTransactionReferenceID: 999,
        MerchantID: 'MERCH',
        StoreID: 'STORE',
        ClientID: 'CLIENT',
        SecurityToken: 'SECRET',
      },
    });

    expect(
      buildCancelPaymentRequest({
        paymentMethod: method,
        data: { amount: 12300, plutusTransactionReferenceID: 999 },
      }),
    ).toEqual({
      url: PINE_LABS_PROD_URL + 'CancelTransactionForced',
      body: {
        Amount: 12300,
        PlutusTransactionReferenceID: 999,
        TakeToHomeScreen: true,
        ConfirmationRequired: true,
        MerchantID: 'MERCH',
        StoreID: 'STORE',
        ClientID: 'CLIENT',
        SecurityToken: 'SECRET',
      },
    });
  });

  it('merges base request params over endpoint payload like Python payload |= base_body', () => {
    const req = buildPineLabsRequest({
      endpoint: 'GetCloudBasedTxnStatus',
      payload: { PlutusTransactionReferenceID: 1, MerchantID: 'OVERRIDE_ME' },
      paymentMethod: method,
    });
    expect(req.body.MerchantID).toBe('MERCH');
  });
});

describe('response mapping', () => {
  it('maps make-payment success and errors', () => {
    expect(
      mapMakePaymentResponse({
        ResponseCode: 0,
        ResponseMessage: 'APPROVED',
        PlutusTransactionReferenceID: 123,
      }),
    ).toEqual({
      responseCode: 0,
      status: 'APPROVED',
      plutusTransactionReferenceID: 123,
    });

    expect(mapMakePaymentResponse({ ResponseCode: 1, ResponseMessage: 'DECLINED' })).toEqual({
      error: 'DECLINED',
    });
    expect(mapMakePaymentResponse({ errorMessage: 'boom' })).toEqual({ error: 'boom' });
    expect(mapMakePaymentResponse({})).toEqual({ error: PINE_LABS_DEFAULT_ERROR });
  });

  it('maps fetch-status success for code 0 with formatted TransactionData and code 1001 without data', () => {
    expect(
      mapFetchPaymentStatusResponse({
        ResponseCode: 0,
        ResponseMessage: 'TXN APPROVED',
        PlutusTransactionReferenceID: 123,
        TransactionData: [
          { Tag: 'Acquirer Name', Value: 'HDFC' },
          { Tag: 'ApprovalCode', Value: 'A1' },
        ],
      }),
    ).toEqual({
      responseCode: 0,
      status: 'TXN APPROVED',
      plutusTransactionReferenceID: 123,
      data: { 'Acquirer Name': 'HDFC', ApprovalCode: 'A1' },
    });

    expect(
      mapFetchPaymentStatusResponse({
        ResponseCode: 1001,
        ResponseMessage: 'TXN UPLOADED',
        PlutusTransactionReferenceID: 123,
        TransactionData: [{ Tag: 'Ignored', Value: 'x' }],
      }),
    ).toEqual({
      responseCode: 1001,
      status: 'TXN UPLOADED',
      plutusTransactionReferenceID: 123,
      data: {},
    });
  });

  it('maps fetch-status errors with the same default message as Odoo', () => {
    expect(mapFetchPaymentStatusResponse({ ResponseCode: 2, ResponseMessage: 'NOPE' })).toEqual({
      error: 'NOPE',
    });
    expect(mapFetchPaymentStatusResponse(null)).toEqual({ error: PINE_LABS_DEFAULT_ERROR });
  });

  it('maps cancel success to the Odoo notification and errors to the message fallback', () => {
    expect(mapCancelPaymentResponse({ ResponseCode: 0, ResponseMessage: 'APPROVED' })).toEqual({
      responseCode: 0,
      notification: PINE_LABS_CANCEL_NOTIFICATION,
    });
    expect(mapCancelPaymentResponse({ errorMessage: 'timeout' })).toEqual({ error: 'timeout' });
    expect(mapCancelPaymentResponse({})).toEqual({ error: PINE_LABS_DEFAULT_ERROR });
  });
});

describe('payment method constraints and provider selection', () => {
  it('allows Pine Labs only for INR company currency', () => {
    expect(
      checkPineLabsTerminal([{ paymentProvider: 'pine_labs', companyCurrencyName: 'INR' }]),
    ).toBeNull();
    expect(
      checkPineLabsTerminal([{ paymentProvider: 'pine_labs', companyCurrencyName: 'USD' }]),
    ).toBe(PINE_LABS_INR_ONLY_ERROR);
    expect(
      checkPineLabsTerminal([{ paymentProvider: 'other', companyCurrencyName: 'USD' }]),
    ).toBeNull();
    expect(
      checkPineLabsTerminal([
        { paymentProvider: 'other', companyCurrencyName: 'USD' },
        { paymentProvider: 'pine_labs', companyCurrencyName: 'INR' },
      ]),
    ).toBeNull();
  });

  it('extends the terminal provider selection with pine_labs', () => {
    expect(pineLabsProviderSelection(['adyen', 'stripe'])).toEqual([
      'adyen',
      'stripe',
      'pine_labs',
    ]);
  });
});
