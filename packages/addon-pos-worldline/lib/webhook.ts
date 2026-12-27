import { WEBHOOK_ACCEPTED_MESSAGE_FUNCTIONS } from './constants';
import { getWorldlinePaymentResult } from './result';
import type { WorldlineWebhookPayload } from './types';

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {};
}

export type WebhookDecision =
  | {
      kind: 'ignore';
      reason:
        | 'unsupported_message_function'
        | 'missing_payment_uuid'
        | 'missing_payment_method'
        | 'missing_pos_session';
    }
  | { kind: 'reject'; reason: 'invalid_payload' }
  | {
      kind: 'notify';
      channel: 'WORLDLINE_API_PAYMENT_STATUS';
      message: {
        payment_uuid: string;
        exchange_id: string;
        pos_session_id: number;
        transaction_id: string | null;
        success: boolean;
        card_brand?: string;
        card_no?: string | false;
        payment_method_authcode?: string;
        error?: string;
      };
    };

export function extractWebhookExchangeId(body: unknown): string | null {
  const data = asObject(asObject(body)['data']);
  const saleToPoiResponse = asObject(data['SaleToPOIServiceResponse']);
  const header = asObject(saleToPoiResponse['Header']);
  const id = header['ExchangeIdentification'];
  return typeof id === 'string' ? id : null;
}

export function extractWebhookMessageFunction(body: unknown): string | null {
  const data = asObject(asObject(body)['data']);
  const saleToPoiResponse = asObject(data['SaleToPOIServiceResponse']);
  const header = asObject(saleToPoiResponse['Header']);
  const fn = header['MessageFunction'];
  return typeof fn === 'string' ? fn : null;
}

export function isAcceptedWebhookMessageFunction(messageFunction: string | null): boolean {
  return messageFunction !== null && WEBHOOK_ACCEPTED_MESSAGE_FUNCTIONS.has(messageFunction);
}

export function decideWebhook(input: {
  body: unknown;
  decodedPayload: WorldlineWebhookPayload | null;
  paymentMethodExists: boolean;
  posSessionExists: boolean;
  currencyName: string;
}): WebhookDecision {
  const messageFunction = extractWebhookMessageFunction(input.body);
  if (!isAcceptedWebhookMessageFunction(messageFunction)) {
    return { kind: 'ignore', reason: 'unsupported_message_function' };
  }

  const exchangeId = extractWebhookExchangeId(input.body);
  const payload = input.decodedPayload;
  if (!payload || !exchangeId || payload.exchange_id !== exchangeId) {
    return { kind: 'reject', reason: 'invalid_payload' };
  }
  if (!payload.payment_uuid) {
    return { kind: 'ignore', reason: 'missing_payment_uuid' };
  }
  if (!input.paymentMethodExists) {
    return { kind: 'ignore', reason: 'missing_payment_method' };
  }
  if (!input.posSessionExists || payload.pos_session_id == null) {
    return { kind: 'ignore', reason: 'missing_pos_session' };
  }

  const data = asObject(asObject(input.body)['data']);
  const saleToPoiResponse = asObject(data['SaleToPOIServiceResponse']);
  const serviceResponse = asObject(saleToPoiResponse['ServiceResponse']);
  const response = serviceResponse['Response'];
  const paymentResponse = serviceResponse['PaymentResponse'];
  const environment = serviceResponse['Environment'];

  return {
    kind: 'notify',
    channel: 'WORLDLINE_API_PAYMENT_STATUS',
    message: {
      payment_uuid: payload.payment_uuid,
      exchange_id: exchangeId,
      pos_session_id: payload.pos_session_id,
      ...getWorldlinePaymentResult({
        response,
        paymentResponse,
        environment,
        currencyName: input.currencyName,
      }),
    },
  };
}
