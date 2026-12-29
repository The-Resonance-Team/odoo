import { describe, expect, test } from 'bun:test';

import {
  isAcceptedNotificationMessageCategory,
  isValidAdyenNotificationHeader,
  parseAdyenTransactionId,
  responseNameForCategory,
  shouldLogAdyenWebhookFailure,
} from '../index';

describe('pos_adyen notification', () => {
  test('validates notification header', () => {
    const good = {
      ProtocolVersion: '3.0',
      MessageClass: 'Service',
      MessageType: 'Response',
      MessageCategory: 'Payment',
      POIID: 'P400Plus-123',
      SaleID: 'Shop (ID: 1)',
      ServiceID: '42',
    };
    expect(isValidAdyenNotificationHeader(good)).toBe(true);
    expect(isValidAdyenNotificationHeader({ ...good, MessageCategory: 'Reversal' })).toBe(true);

    expect(isValidAdyenNotificationHeader({ ...good, ProtocolVersion: '2.0' })).toBe(false);
    expect(isValidAdyenNotificationHeader({ ...good, MessageClass: 'Event' })).toBe(false);
    expect(isValidAdyenNotificationHeader({ ...good, MessageType: 'Request' })).toBe(false);
    expect(isValidAdyenNotificationHeader({ ...good, MessageCategory: 'Diagnosis' })).toBe(false);
    expect(isValidAdyenNotificationHeader({ ...good, POIID: '' })).toBe(false);
    expect(isValidAdyenNotificationHeader(null)).toBe(false);
  });

  test('maps category to response name', () => {
    expect(responseNameForCategory('Payment')).toBe('PaymentResponse');
    expect(responseNameForCategory('Reversal')).toBe('ReversalResponse');
    expect(isAcceptedNotificationMessageCategory('Payment')).toBe(true);
    expect(isAcceptedNotificationMessageCategory('Nope')).toBe(false);
  });

  test('parses transaction id "<uuid>--<sessionId>"', () => {
    expect(parseAdyenTransactionId('abc-123--42')).toEqual({ orderUuid: 'abc-123', sessionId: 42 });
    expect(parseAdyenTransactionId('abc--0')).toEqual({ orderUuid: 'abc', sessionId: 0 });
    expect(parseAdyenTransactionId('abc--1--2')).toBeNull();
    expect(parseAdyenTransactionId('abc--x')).toBeNull();
    expect(parseAdyenTransactionId('--1')).toBeNull();
    expect(parseAdyenTransactionId('')).toBeNull();
    expect(parseAdyenTransactionId(null)).toBeNull();
  });

  test('logs failed capture/authorisation adjustment webhooks', () => {
    expect(shouldLogAdyenWebhookFailure({ eventCode: 'CAPTURE', success: 'false' })).toBe(true);
    expect(
      shouldLogAdyenWebhookFailure({ eventCode: 'AUTHORISATION_ADJUSTMENT', success: 'false' }),
    ).toBe(true);
    expect(shouldLogAdyenWebhookFailure({ eventCode: 'CAPTURE', success: 'true' })).toBe(false);
    expect(shouldLogAdyenWebhookFailure({ eventCode: 'OTHER', success: 'false' })).toBe(false);
  });
});
