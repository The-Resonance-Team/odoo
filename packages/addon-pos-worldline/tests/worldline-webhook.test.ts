import { describe, expect, test } from 'bun:test';

import {
  decideWebhook,
  extractWebhookExchangeId,
  extractWebhookMessageFunction,
  isAcceptedWebhookMessageFunction,
} from '../index';

const approvedBody = {
  data: {
    SaleToPOIServiceResponse: {
      Header: {
        MessageFunction: 'SaleFinancialServiceResponse',
        ExchangeIdentification: 'exchange-id',
      },
      ServiceResponse: {
        Response: { Response: 'Successful' },
        Environment: {
          POI: { Identification: { Identification: 'WORLDLINE123' } },
          Card: { CardBrand: 'MAESTRO', MaskedPAN: 'XXXXXXXXXXXXX5006' },
        },
        PaymentResponse: {
          SaleTransactionIdentification: { TransactionReference: 'payment-uuid' },
          POITransactionIdentification: { TransactionReference: '2;00999100022;92986866332;' },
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
};

const decoded = {
  exchange_id: 'exchange-id',
  payment_uuid: 'payment-uuid',
  payment_method_id: 7,
  pos_session_id: 1,
};

describe('webhook helpers', () => {
  test('extracts header fields', () => {
    expect(extractWebhookMessageFunction(approvedBody)).toBe('SaleFinancialServiceResponse');
    expect(extractWebhookExchangeId(approvedBody)).toBe('exchange-id');
    expect(isAcceptedWebhookMessageFunction('SaleFinancialServiceResponse')).toBe(true);
    expect(isAcceptedWebhookMessageFunction('Abort')).toBe(true);
    expect(isAcceptedWebhookMessageFunction('Status')).toBe(false);
    expect(isAcceptedWebhookMessageFunction(null)).toBe(false);
  });
});

describe('webhook decision', () => {
  test('notifies on approved webhook', () => {
    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: decoded,
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({
      kind: 'notify',
      channel: 'WORLDLINE_API_PAYMENT_STATUS',
      message: {
        payment_uuid: 'payment-uuid',
        exchange_id: 'exchange-id',
        pos_session_id: 1,
        transaction_id: '2;00999100022;92986866332;',
        success: true,
        card_brand: 'MAESTRO',
        card_no: '5006',
        payment_method_authcode: '678803',
      },
    });
  });

  test('notifies on cancelled webhook without transaction reference', () => {
    const body = {
      data: {
        SaleToPOIServiceResponse: {
          Header: {
            MessageFunction: 'SaleFinancialServiceResponse',
            ExchangeIdentification: 'exchange-id',
          },
          ServiceResponse: {
            Response: {
              Response: 'Failed',
              ResponseReason: 'Cancel',
              AdditionalResponseInformation: 'WPI_ERR_COND_USER_CANCEL:EFT_E_CARDHOLDER_ABORT',
            },
            Environment: { POI: { Identification: { Identification: 'WORLDLINE123' } } },
            PaymentResponse: {},
          },
        },
      },
    };
    expect(
      decideWebhook({
        body,
        decodedPayload: decoded,
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({
      kind: 'notify',
      channel: 'WORLDLINE_API_PAYMENT_STATUS',
      message: {
        payment_uuid: 'payment-uuid',
        exchange_id: 'exchange-id',
        pos_session_id: 1,
        transaction_id: null,
        success: false,
        error: 'Transaction was cancelled on the terminal. Please try again.',
      },
    });
  });

  test('notifies on abort timeout webhook', () => {
    const body = {
      data: {
        SaleToPOIServiceResponse: {
          Header: { MessageFunction: 'Abort', ExchangeIdentification: 'exchange-id' },
          ServiceResponse: {
            Environment: {},
            ServiceContent: 'FinancialPaymentResponse',
            Response: {
              Response: 'Failed',
              ResponseReason: 'Refusal',
              AdditionalResponseInformation: 'WPI_ERR_COND_TRANSACTION_TIMEOUT:Operation timed out',
            },
          },
        },
      },
    };
    expect(
      decideWebhook({
        body,
        decodedPayload: decoded,
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({
      kind: 'notify',
      channel: 'WORLDLINE_API_PAYMENT_STATUS',
      message: {
        payment_uuid: 'payment-uuid',
        exchange_id: 'exchange-id',
        pos_session_id: 1,
        transaction_id: null,
        success: false,
        error:
          'The transaction did not start on the terminal in time. Please make sure the terminal is turned on and connected to the internet, then try again.',
      },
    });
  });

  test('rejects invalid payload', () => {
    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: null,
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({ kind: 'reject', reason: 'invalid_payload' });

    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: { ...decoded, exchange_id: 'other' },
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({ kind: 'reject', reason: 'invalid_payload' });
  });

  test('ignores unsupported or incomplete notifications', () => {
    const ignoredFn = {
      data: {
        SaleToPOIServiceResponse: {
          Header: { MessageFunction: 'Status', ExchangeIdentification: 'exchange-id' },
        },
      },
    };
    expect(
      decideWebhook({
        body: ignoredFn,
        decodedPayload: decoded,
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({
      kind: 'ignore',
      reason: 'unsupported_message_function',
    });

    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: { ...decoded, payment_uuid: null },
        paymentMethodExists: true,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({ kind: 'ignore', reason: 'missing_payment_uuid' });

    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: decoded,
        paymentMethodExists: false,
        posSessionExists: true,
        currencyName: 'EUR',
      }),
    ).toEqual({ kind: 'ignore', reason: 'missing_payment_method' });

    expect(
      decideWebhook({
        body: approvedBody,
        decodedPayload: decoded,
        paymentMethodExists: true,
        posSessionExists: false,
        currencyName: 'EUR',
      }),
    ).toEqual({ kind: 'ignore', reason: 'missing_pos_session' });
  });
});
