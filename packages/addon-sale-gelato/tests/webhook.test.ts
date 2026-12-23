import { describe, expect, test } from 'bun:test';

import {
  checkGelatoWebhookSignature,
  extractGelatoTrackingData,
  parseGelatoOrderReferenceId,
  planGelatoWebhook,
} from '../index';

// Odoo source: odoo-old/addons/sale_gelato/controllers/main.py.

describe('parseGelatoOrderReferenceId', () => {
  test('Python int() of numbers and integer strings', () => {
    expect(parseGelatoOrderReferenceId(12)).toBe(12);
    expect(parseGelatoOrderReferenceId(12.9)).toBe(12);
    expect(parseGelatoOrderReferenceId('12')).toBe(12);
    expect(parseGelatoOrderReferenceId(' 12 ')).toBe(12);
    expect(parseGelatoOrderReferenceId('+12')).toBe(12);
    expect(parseGelatoOrderReferenceId('1_000')).toBe(1000);
    expect(parseGelatoOrderReferenceId(true)).toBe(1);
  });

  test('the test placeholder and non-integers fail like ValueError', () => {
    expect(parseGelatoOrderReferenceId('{{MyOrderId}}')).toBeNull();
    expect(parseGelatoOrderReferenceId('12.5')).toBeNull();
    expect(parseGelatoOrderReferenceId(null)).toBeNull();
    expect(parseGelatoOrderReferenceId(Number.NaN)).toBeNull();
  });
});

describe('checkGelatoWebhookSignature', () => {
  test('a missing secret is refused (main.py:112-120)', () => {
    expect(checkGelatoWebhookSignature('abc', null)).toBe('missing-secret');
    expect(checkGelatoWebhookSignature('abc', '')).toBe('missing-secret');
  });

  test('the signature must match exactly', () => {
    expect(checkGelatoWebhookSignature('abc', 'abc')).toBe('valid');
    expect(checkGelatoWebhookSignature('abc', 'abd')).toBe('invalid');
  });
});

describe('extractGelatoTrackingData', () => {
  test('the first tracking code wins per URL (main.py:124-138)', () => {
    expect(
      extractGelatoTrackingData([
        {
          fulfillments: [
            { trackingUrl: 'https://a', trackingCode: 'A1' },
            { trackingUrl: 'https://b', trackingCode: 'B1' },
          ],
        },
        { fulfillments: [{ trackingUrl: 'https://a', trackingCode: 'A2' }] },
      ]),
    ).toEqual({ 'https://a': 'A1', 'https://b': 'B1' });
  });
});

describe('planGelatoWebhook', () => {
  const base = { orderExists: true, orderDisplayName: 'S00012' };
  const event = (patch: Record<string, unknown>) => ({
    eventData: { event: 'order_status_updated', orderReferenceId: 12, ...patch },
    ...base,
  });

  test('another event is ignored (main.py:38)', () => {
    expect(planGelatoWebhook({ eventData: { event: 'something_else' }, ...base })).toEqual({
      kind: 'ignore',
    });
  });

  test('the test placeholder is discarded (main.py:40-43)', () => {
    expect(
      planGelatoWebhook(event({ orderReferenceId: '{{MyOrderId}}', orderExists: false })),
    ).toEqual({ kind: 'discard', reason: 'test-notification' });
  });

  test('an unknown order is discarded (main.py:44-46)', () => {
    expect(planGelatoWebhook({ ...event({}), orderExists: false })).toEqual({
      kind: 'discard',
      reason: 'unknown-order',
    });
  });

  test('a failed fulfillment posts the Gelato comment (main.py:54-64)', () => {
    expect(planGelatoWebhook(event({ fulfillmentStatus: 'failed', comment: 'Paper out' }))).toEqual(
      {
        kind: 'post-message',
        message: 'Gelato could not proceed with the fulfillment of order S00012: Paper out',
      },
    );
  });

  test('a canceled fulfillment cancels the order (main.py:65-84)', () => {
    expect(planGelatoWebhook(event({ fulfillmentStatus: 'canceled' }))).toEqual({
      kind: 'cancel-order',
      message: 'Gelato has canceled order S00012.',
    });
  });

  test('an in-transit fulfillment sends the tracking email (main.py:85-92)', () => {
    expect(
      planGelatoWebhook(
        event({
          fulfillmentStatus: 'in_transit',
          items: [{ fulfillments: [{ trackingUrl: 'https://a', trackingCode: 'A1' }] }],
        }),
      ),
    ).toEqual({
      kind: 'send-status-email',
      delivered: false,
      trackingData: { 'https://a': 'A1' },
    });
  });

  test('a delivered fulfillment sends the delivered email (main.py:93-98)', () => {
    expect(planGelatoWebhook(event({ fulfillmentStatus: 'delivered' }))).toEqual({
      kind: 'send-status-email',
      delivered: true,
      trackingData: {},
    });
  });

  test('a returned fulfillment posts a message (main.py:99-104)', () => {
    expect(planGelatoWebhook(event({ fulfillmentStatus: 'returned' }))).toEqual({
      kind: 'post-message',
      message: 'Gelato has returned order S00012.',
    });
  });

  test('an unknown fulfillment status does nothing', () => {
    expect(planGelatoWebhook(event({ fulfillmentStatus: 'shipped' }))).toEqual({ kind: 'none' });
    expect(planGelatoWebhook(event({}))).toEqual({ kind: 'none' });
  });
});
