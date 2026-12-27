import {
  INTEGRATOR_ID,
  NUMBER_OF_RETRIES,
  PROD_BASE_URL,
  PROTOCOL_VERSION,
  SALE_SOFTWARE_VERSION,
  TEST_BASE_URL,
} from './constants';
import type { WorldlineTransactionType, WorldlineWebhookPayload } from './types';

export interface WorldlineRequestConfig {
  testMode: boolean;
  apiKey: string;
  merchantId: string;
  terminalId: string;
  webhookUrl: string;
  currencyName: string;
  paymentMethodId: number;
}

export function getWorldlineBaseUrl(testMode: boolean): string {
  return testMode ? TEST_BASE_URL : PROD_BASE_URL;
}

export function buildWebhookPayload(input: {
  exchangeId: string;
  paymentUuid?: string | null;
  paymentMethodId: number;
  posSessionId?: number | null;
}): WorldlineWebhookPayload {
  return {
    exchange_id: input.exchangeId,
    payment_uuid: input.paymentUuid ?? null,
    payment_method_id: input.paymentMethodId,
    pos_session_id: input.posSessionId ?? null,
  };
}

export function buildWebhookUrl(webhookUrl: string, signedPayload: string): string {
  return `${webhookUrl}?payload=${encodeURIComponent(signedPayload)}`;
}

export function buildPoiEnvironment(terminalId: string): Record<string, unknown> {
  return {
    POI: {
      Identification: {
        Identification: terminalId,
      },
    },
  };
}

export function buildHeader(input: {
  messageFunction:
    | 'SaleFinancialServiceRequest'
    | 'Abort'
    | 'MessageStatusRequest'
    | 'DeviceRequest';
  exchangeId: string;
  now: string;
  webhookUrl: string;
  signedPayload: string;
}): Record<string, unknown> {
  return {
    MessageFunction: input.messageFunction,
    ProtocolVersion: PROTOCOL_VERSION,
    ExchangeIdentification: input.exchangeId,
    CreationDateTime: input.now,
    InitiatingParty: {
      Identification: 'Odoo Point Of Sale',
      Type: 'Merchant',
    },
    SalesSystemInfo: {
      IntegratorId: INTEGRATOR_ID,
      SaleSoftware: [
        {
          Type: 'ECR',
          Status: {
            VersionNumber: SALE_SOFTWARE_VERSION,
          },
        },
      ],
    },
    WebhookUrl: buildWebhookUrl(input.webhookUrl, input.signedPayload),
    NumberOfRetries: NUMBER_OF_RETRIES,
  };
}

export function buildTransactionJson(input: {
  config: Pick<
    WorldlineRequestConfig,
    'terminalId' | 'webhookUrl' | 'currencyName' | 'paymentMethodId'
  >;
  transactionType: WorldlineTransactionType;
  amount: number;
  paymentUuid: string;
  posSessionId: number;
  exchangeId: string;
  now: string;
  signedPayload: string;
}): Record<string, unknown> {
  const { config } = input;
  const paymentTransaction = {
    TransactionType: input.transactionType,
    TransactionIdentification: {
      TransactionDateTime: input.now,
      TransactionReference: input.paymentUuid,
    },
    TransactionDetails: {
      Currency: config.currencyName,
      TotalAmount: input.amount,
    },
  };
  return {
    SaleToPOIServiceRequest: {
      Header: buildHeader({
        messageFunction: 'SaleFinancialServiceRequest',
        exchangeId: input.exchangeId,
        now: input.now,
        webhookUrl: config.webhookUrl,
        signedPayload: input.signedPayload,
      }),
      ServiceRequest: {
        Environment: buildPoiEnvironment(config.terminalId),
        ServiceContent: 'FinancialPaymentRequest',
        PaymentRequest: {
          PaymentTransaction: paymentTransaction,
        },
      },
    },
  };
}

export function buildCancelJson(input: {
  config: Pick<WorldlineRequestConfig, 'terminalId' | 'webhookUrl' | 'paymentMethodId'>;
  exchangeIdToAbort: string;
  abortExchangeId: string;
  paymentUuid: string;
  posSessionId: number;
  now: string;
  signedPayload: string;
}): Record<string, unknown> {
  const { config } = input;
  return {
    SaleToPOIAbort: {
      Header: buildHeader({
        messageFunction: 'Abort',
        exchangeId: input.abortExchangeId,
        now: input.now,
        webhookUrl: config.webhookUrl,
        signedPayload: input.signedPayload,
      }),
      Abort: {
        Environment: buildPoiEnvironment(config.terminalId),
        SystemAbort: {
          ExchangeIdentification: input.exchangeIdToAbort,
          AbortReason: 'Cancelled from the Point of Sale',
        },
      },
    },
  };
}

export function buildStatusJson(input: {
  config: Pick<WorldlineRequestConfig, 'terminalId' | 'webhookUrl' | 'paymentMethodId'>;
  exchangeIdToCheck: string;
  statusExchangeId: string;
  now: string;
  signedPayload: string;
}): Record<string, unknown> {
  const { config } = input;
  const header = buildHeader({
    messageFunction: 'MessageStatusRequest',
    exchangeId: input.statusExchangeId,
    now: input.now,
    webhookUrl: config.webhookUrl,
    signedPayload: input.signedPayload,
  });
  return {
    SaleToPOIMessageStatusRequest: {
      Header: header,
      StatusRequest: {
        Environment: buildPoiEnvironment(config.terminalId),
        MessageStatusRequestData: {
          ExchangeIdentification: input.exchangeIdToCheck,
          InitiatingParty: (header as { InitiatingParty: unknown }).InitiatingParty,
        },
      },
    },
  };
}

export function buildImageScreenJson(input: {
  config: Pick<WorldlineRequestConfig, 'terminalId' | 'webhookUrl' | 'paymentMethodId'>;
  imageBase64: string;
  exchangeId: string;
  now: string;
  signedPayload: string;
}): Record<string, unknown> {
  const { config } = input;
  return {
    SaleToPOIDeviceRequest: {
      Header: buildHeader({
        messageFunction: 'DeviceRequest',
        exchangeId: input.exchangeId,
        now: input.now,
        webhookUrl: config.webhookUrl,
        signedPayload: input.signedPayload,
      }),
      DeviceRequest: {
        InputRequest: {
          DisplayOutput: {
            MessageContent: {
              ImageScreen: {
                ShowLogo: false,
                ImageBase64: input.imageBase64,
                PrimaryButton: {
                  ButtonId: 'close',
                  ButtonContent: 'OK',
                },
              },
            },
          },
          InputData: {
            MaximumInputTime: 0,
          },
        },
      },
    },
  };
}

export function buildRequestUrl(input: {
  baseUrl: string;
  merchantId: string;
  terminalId: string;
  endpoint: 'payments' | 'status/sync' | 'device';
}): string {
  return `${input.baseUrl}/api/v2/merchants/${input.merchantId}/terminals/${input.terminalId}/${input.endpoint}`;
}

export function buildAuthHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
}

export function getTimeoutMessage(terminalId: string): string {
  return `Worldline request to terminal ${terminalId} timed out. Please make sure the terminal is connected to internet and try again.`;
}
