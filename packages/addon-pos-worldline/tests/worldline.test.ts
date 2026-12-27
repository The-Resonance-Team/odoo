import { describe, expect, test } from 'bun:test';

import {
  NUMBER_OF_RETRIES,
  PROTOCOL_VERSION,
  SALE_SOFTWARE_VERSION,
  INTEGRATOR_ID,
  TEST_BASE_URL,
  PROD_BASE_URL,
  buildAuthHeaders,
  buildCancelJson,
  buildHeader,
  buildImageScreenJson,
  buildRequestUrl,
  buildStatusJson,
  buildTransactionJson,
  buildWebhookPayload,
  buildWebhookUrl,
  canSendWorldlineRequest,
  computeWorldlineWebhookUrl,
  decideWebhook,
  extractWebhookExchangeId,
  extractWebhookMessageFunction,
  getTimeoutMessage,
  getWorldlineBaseUrl,
  getWorldlineCurrency,
  getWorldlineErrorMessage,
  getWorldlinePaymentResult,
  interpretTransactionStatusResult,
  isAcceptedWebhookMessageFunction,
  planWorldlineTestAction,
  worldlineAccessErrorMessage,
} from '../index';

const config = {
  terminalId: 'WORLDLINE123',
  webhookUrl: 'https://example.com/pos_worldline/webhook',
  currencyName: 'EUR',
  paymentMethodId: 7,
};

const signed = 'signed-payload';

describe('payment method helpers', () => {
  test('computes webhook url', () => {
    expect(computeWorldlineWebhookUrl('https://shop.example')).toBe(
      'https://shop.example/pos_worldline/webhook',
    );
  });

  test('selects journal currency then company currency', () => {
    expect(getWorldlineCurrency({ journalCurrencyName: 'EUR', companyCurrencyName: 'USD' })).toBe(
      'EUR',
    );
    expect(getWorldlineCurrency({ journalCurrencyName: null, companyCurrencyName: 'USD' })).toBe(
      'USD',
    );
    expect(getWorldlineCurrency({ companyCurrencyName: 'USD' })).toBe('USD');
  });

  test('access check is restricted to pos users', () => {
    expect(canSendWorldlineRequest(true)).toBe(true);
    expect(canSendWorldlineRequest(false)).toBe(false);
    expect(worldlineAccessErrorMessage()).toBe(
      "Only 'group_pos_user' are allowed to send a Worldline API payment request",
    );
  });

  test('builds base url by mode', () => {
    expect(getWorldlineBaseUrl(true)).toBe(TEST_BASE_URL);
    expect(getWorldlineBaseUrl(false)).toBe(PROD_BASE_URL);
  });
});

describe('request builders', () => {
  test('builds webhook payload shape', () => {
    expect(
      buildWebhookPayload({
        exchangeId: 'ex-1',
        paymentUuid: 'uuid',
        paymentMethodId: 7,
        posSessionId: 1,
      }),
    ).toEqual({
      exchange_id: 'ex-1',
      payment_uuid: 'uuid',
      payment_method_id: 7,
      pos_session_id: 1,
    });
  });

  test('builds webhook url with encoded payload', () => {
    expect(buildWebhookUrl('https://example.com/pos_worldline/webhook', 'a+b/=')).toBe(
      'https://example.com/pos_worldline/webhook?payload=a%2Bb%2F%3D',
    );
  });

  test('builds transaction json for card payment', () => {
    const json = buildTransactionJson({
      config,
      transactionType: 'CardPayment',
      amount: 5,
      paymentUuid: 'uuid',
      posSessionId: 1,
      exchangeId: 'exchange-id',
      now: '2026-08-18T09:11:08.497+00:00',
      signedPayload: signed,
    }) as any;

    const req = json.SaleToPOIServiceRequest;
    const header = req.Header;
    expect(header.MessageFunction).toBe('SaleFinancialServiceRequest');
    expect(header.ProtocolVersion).toBe(PROTOCOL_VERSION);
    expect(header.ExchangeIdentification).toBe('exchange-id');
    expect(header.CreationDateTime).toBe('2026-08-18T09:11:08.497+00:00');
    expect(header.InitiatingParty).toEqual({
      Identification: 'Odoo Point Of Sale',
      Type: 'Merchant',
    });
    expect(header.SalesSystemInfo.IntegratorId).toBe(INTEGRATOR_ID);
    expect(header.SalesSystemInfo.SaleSoftware[0].Status.VersionNumber).toBe(SALE_SOFTWARE_VERSION);
    expect(header.NumberOfRetries).toBe(NUMBER_OF_RETRIES);
    expect(header.WebhookUrl).toBe(
      'https://example.com/pos_worldline/webhook?payload=signed-payload',
    );

    const service = req.ServiceRequest;
    expect(service.Environment.POI.Identification.Identification).toBe('WORLDLINE123');
    expect(service.ServiceContent).toBe('FinancialPaymentRequest');
    const tx = service.PaymentRequest.PaymentTransaction;
    expect(tx.TransactionType).toBe('CardPayment');
    expect(tx.TransactionIdentification.TransactionReference).toBe('uuid');
    expect(tx.TransactionDetails.TotalAmount).toBe(5);
    expect(tx.TransactionDetails.Currency).toBe('EUR');
    expect(tx.OriginalTransaction).toBeUndefined();
  });

  test('builds transaction json for refund', () => {
    const json = buildTransactionJson({
      config,
      transactionType: 'Refund',
      amount: 5,
      paymentUuid: 'uuid',
      posSessionId: 1,
      exchangeId: 'exchange-id',
      now: '2026-08-18T09:11:08.497+00:00',
      signedPayload: signed,
    }) as any;
    const tx = json.SaleToPOIServiceRequest.ServiceRequest.PaymentRequest.PaymentTransaction;
    expect(tx.TransactionType).toBe('Refund');
    expect(tx.TransactionDetails.TotalAmount).toBe(5);
    expect(tx.OriginalTransaction).toBeUndefined();
  });

  test('builds cancel json', () => {
    const json = buildCancelJson({
      config,
      exchangeIdToAbort: 'orig-ex',
      abortExchangeId: 'abort-ex',
      paymentUuid: 'uuid',
      posSessionId: 1,
      now: '2026-08-18T09:11:08.497+00:00',
      signedPayload: signed,
    }) as any;
    const abort = json.SaleToPOIAbort;
    expect(abort.Header.MessageFunction).toBe('Abort');
    expect(abort.Header.ExchangeIdentification).toBe('abort-ex');
    expect(abort.Abort.Environment.POI.Identification.Identification).toBe('WORLDLINE123');
    expect(abort.Abort.SystemAbort.ExchangeIdentification).toBe('orig-ex');
    expect(abort.Abort.SystemAbort.AbortReason).toBe('Cancelled from the Point of Sale');
  });

  test('builds status json', () => {
    const json = buildStatusJson({
      config,
      exchangeIdToCheck: 'exchange-id',
      statusExchangeId: 'status-ex',
      now: '2026-08-18T09:11:08.497+00:00',
      signedPayload: signed,
    }) as any;
    const req = json.SaleToPOIMessageStatusRequest;
    expect(req.Header.MessageFunction).toBe('MessageStatusRequest');
    expect(req.Header.ExchangeIdentification).toBe('status-ex');
    const data = req.StatusRequest.MessageStatusRequestData;
    expect(data.ExchangeIdentification).toBe('exchange-id');
    expect(data.InitiatingParty).toEqual(req.Header.InitiatingParty);
  });

  test('builds image screen json', () => {
    const json = buildImageScreenJson({
      config,
      imageBase64: 'BASE64',
      exchangeId: 'ex',
      now: '2026-08-18T09:11:08.497+00:00',
      signedPayload: signed,
    }) as any;
    const req = json.SaleToPOIDeviceRequest;
    expect(req.Header.MessageFunction).toBe('DeviceRequest');
    const imageScreen = req.DeviceRequest.InputRequest.DisplayOutput.MessageContent.ImageScreen;
    expect(imageScreen.ShowLogo).toBe(false);
    expect(imageScreen.ImageBase64).toBe('BASE64');
    expect(imageScreen.PrimaryButton).toEqual({ ButtonId: 'close', ButtonContent: 'OK' });
    expect(req.DeviceRequest.InputRequest.InputData.MaximumInputTime).toBe(0);
  });

  test('builds request urls and auth headers', () => {
    expect(
      buildRequestUrl({
        baseUrl: TEST_BASE_URL,
        merchantId: 'MERCHANT123',
        terminalId: 'WORLDLINE123',
        endpoint: 'payments',
      }),
    ).toBe(`${TEST_BASE_URL}/api/v2/merchants/MERCHANT123/terminals/WORLDLINE123/payments`);
    expect(
      buildRequestUrl({
        baseUrl: TEST_BASE_URL,
        merchantId: 'MERCHANT123',
        terminalId: 'WORLDLINE123',
        endpoint: 'status/sync',
      }).endsWith('/status/sync'),
    ).toBe(true);
    expect(
      buildRequestUrl({
        baseUrl: TEST_BASE_URL,
        merchantId: 'MERCHANT123',
        terminalId: 'WORLDLINE123',
        endpoint: 'device',
      }).endsWith('/device'),
    ).toBe(true);
    expect(buildAuthHeaders('k')).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer k',
    });
    expect(getTimeoutMessage('WORLDLINE123')).toContain('WORLDLINE123');
  });
});
