import { describe, expect, test } from 'bun:test';

import {
  decideWebhook,
  getWorldlineErrorMessage,
  getWorldlinePaymentResult,
  interpretTransactionStatusResult,
  isWorldlineApproved,
  planWorldlineTestAction,
} from '../index';

describe('error mapping', () => {
  test('maps known error codes', () => {
    expect(getWorldlineErrorMessage({ Response: 'Successful' }, 'EUR')).toBe(false);
    expect(
      getWorldlineErrorMessage(
        {
          ResponseReason: 'Busy',
          AdditionalResponseInformation: 'WPI_ERR_COND_BUSY:Busy, another request already running',
        },
        'EUR',
      ),
    ).toBe('The terminal is currently busy with a different transaction. Please try again later.');
    expect(
      getWorldlineErrorMessage(
        {
          ResponseReason: 'NotAllowed',
          AdditionalResponseInformation: 'WPI_ERR_COND_INVALID_CURRENCY:EP2_E_CURR_NOT_INITIALIZED',
        },
        'USD',
      ),
    ).toBe('The currency USD is not supported by the terminal. Contact Worldline to activate it.');
    expect(
      getWorldlineErrorMessage(
        { ResponseReason: 'UnknownReason', AdditionalResponseInformation: 'WPI_ERR_UNKNOWN' },
        'EUR',
      ),
    ).toBe('An error has occured during transaction handling, please try again.');
    expect(
      getWorldlineErrorMessage(
        {
          ResponseReason: 'Cancel',
          AdditionalResponseInformation: 'WPI_ERR_COND_USER_CANCEL:EFT_E_CARDHOLDER_ABORT',
        },
        'EUR',
      ),
    ).toBe('Transaction was cancelled on the terminal. Please try again.');
    expect(
      getWorldlineErrorMessage(
        {
          ResponseReason: 'Timeout',
          AdditionalResponseInformation: 'WPI_ERR_COND_TRANSACTION_TIMEOUT:Operation timed out',
        },
        'EUR',
      ),
    ).toBe(
      'The transaction did not start on the terminal in time. Please make sure the terminal is turned on and connected to the internet, then try again.',
    );
  });
});

describe('payment result extraction', () => {
  const approvedResponse = { Response: 'Successful' };
  const approvedPayment = {
    POITransactionIdentification: { TransactionReference: '2;00999100022;92986866332;' },
    RetailerPaymentResult: {
      TransactionResponse: {
        AuthorisationResult: {
          ResponseToAuthorisation: { Response: 'Approved' },
          AuthorisationCode: '678803',
        },
      },
    },
  };

  test('detects approval', () => {
    expect(isWorldlineApproved(approvedResponse, approvedPayment)).toBe(true);
    expect(isWorldlineApproved({ Response: 'Failed' }, approvedPayment)).toBe(false);
  });

  test('builds approved result', () => {
    expect(
      getWorldlinePaymentResult({
        response: approvedResponse,
        paymentResponse: approvedPayment,
        environment: { Card: { CardBrand: 'MAESTRO', MaskedPAN: 'XXXXXXXXXXXXX5006' } },
        currencyName: 'EUR',
      }),
    ).toEqual({
      transaction_id: '2;00999100022;92986866332;',
      success: true,
      card_brand: 'MAESTRO',
      card_no: '5006',
      payment_method_authcode: '678803',
    });
  });

  test('builds failed result with mapped error', () => {
    expect(
      getWorldlinePaymentResult({
        response: {
          Response: 'Failed',
          ResponseReason: 'Cancel',
          AdditionalResponseInformation: 'WPI_ERR_COND_USER_CANCEL:EFT_E_CARDHOLDER_ABORT',
        },
        paymentResponse: {
          POITransactionIdentification: {},
          RetailerPaymentResult: {
            TransactionResponse: {
              AuthorisationResult: { ResponseToAuthorisation: { Response: 'Declined' } },
            },
          },
        },
        environment: {},
        currencyName: 'EUR',
      }),
    ).toEqual({
      transaction_id: null,
      success: false,
      error: 'Transaction was cancelled on the terminal. Please try again.',
    });
  });
});

describe('transaction status interpretation', () => {
  test('returns done for approved repeated payment response', () => {
    const result = interpretTransactionStatusResult({
      exchangeId: 'exchange-id',
      currencyName: 'EUR',
      result: {
        data: {
          SaleToPOIMessageStatusResponse: {
            StatusResponse: {
              Environment: { Card: { CardBrand: 'MAESTRO', MaskedPAN: 'XXXXXXXXXXXXX5006' } },
              MessageStatusResponseData: {
                TransactionResponse: { Response: 'Successful' },
                RepeatedPaymentResponse: {
                  POITransactionIdentification: {
                    TransactionReference: '2;00999100022;92986866332;',
                  },
                  RetailerPaymentResult: {
                    TransactionResponse: {
                      AuthorisationResult: {
                        ResponseToAuthorisation: { Response: 'Approved' },
                        AuthorisationCode: '678803',
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    expect(result).toEqual({
      status: 'done',
      exchange_id: 'exchange-id',
      transaction_id: '2;00999100022;92986866332;',
      success: true,
      card_brand: 'MAESTRO',
      card_no: '5006',
      payment_method_authcode: '678803',
    });
  });

  test('returns pending when repeated payment response is missing', () => {
    const inProgress = {
      data: {
        SaleToPOIMessageStatusResponse: {
          StatusResponse: {
            MessageStatusResponseData: {
              TransactionResponse: { Response: 'Failed', ResponseReason: 'InProgress' },
            },
          },
        },
      },
    };
    expect(
      interpretTransactionStatusResult({
        result: inProgress,
        exchangeId: 'exchange-id',
        currencyName: 'EUR',
      }),
    ).toEqual({ status: 'pending' });

    const waitingCard = {
      data: {
        SaleToPOIMessageStatusResponse: {
          StatusResponse: {
            MessageStatusResponseData: {
              TransactionResponse: { Response: 'Successful' },
            },
          },
        },
      },
    };
    expect(
      interpretTransactionStatusResult({
        result: waitingCard,
        exchangeId: 'exchange-id',
        currencyName: 'EUR',
      }),
    ).toEqual({ status: 'pending' });
  });

  test('returns pending with error when request itself failed', () => {
    expect(
      interpretTransactionStatusResult({
        result: { error: 'Invalid terminal' },
        exchangeId: 'exchange-id',
        currencyName: 'EUR',
      }),
    ).toEqual({
      status: 'pending',
      error: 'Invalid terminal',
    });
  });

  test('returns done failure for cancelled repeated response', () => {
    const failed = {
      data: {
        SaleToPOIMessageStatusResponse: {
          StatusResponse: {
            MessageStatusResponseData: {
              TransactionResponse: {
                Response: 'Failed',
                ResponseReason: 'Cancel',
                AdditionalResponseInformation: 'WPI_ERR_COND_USER_CANCEL:EFT_E_CARDHOLDER_ABORT',
              },
              RepeatedPaymentResponse: {
                SaleTransactionIdentification: {},
                POITransactionIdentification: {},
                RetailerPaymentResult: {
                  TransactionType: 'CardPayment',
                  TransactionResponse: {
                    AuthorisationResult: { ResponseToAuthorisation: { Response: 'Declined' } },
                  },
                },
                PaymentReceipt: [],
              },
            },
          },
        },
      },
    };

    expect(
      interpretTransactionStatusResult({
        result: failed,
        exchangeId: 'exchange-id',
        currencyName: 'EUR',
      }),
    ).toEqual({
      status: 'done',
      exchange_id: 'exchange-id',
      transaction_id: null,
      success: false,
      error: 'Transaction was cancelled on the terminal. Please try again.',
    });
  });
});

describe('test action plan', () => {
  test('maps success and error to notifications', () => {
    expect(planWorldlineTestAction({})).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'success',
        message:
          'Worldline request sent successfully. Check the terminal to see if the image is displayed.',
      },
    });
    expect(planWorldlineTestAction({ error: 'boom' })).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: { type: 'danger', message: 'Worldline request failed: boom' },
    });
  });
});
