import { describe, expect, test } from 'bun:test';

import {
  GELATO_CONNECTION_ERROR_MESSAGE,
  interpretGelatoResponse,
  planGelatoRequest,
} from '../index';

// Odoo source: odoo-old/addons/sale_gelato/utils.py:13-45.

const base = {
  apiKey: 'secret',
  subdomain: 'order',
  version: 'v4',
  endpoint: 'orders:quote',
};

describe('planGelatoRequest', () => {
  test('the URL and the API key header (utils.py:27-29)', () => {
    expect(planGelatoRequest({ ...base, payload: { a: 1 } })).toEqual({
      url: 'https://order.gelatoapis.com/v4/orders:quote',
      headers: { 'X-API-KEY': 'secret' },
      method: 'POST',
      json: { a: 1 },
    });
  });

  test('an empty key is None, like api_key or None', () => {
    expect(planGelatoRequest({ ...base, apiKey: '' }).headers).toEqual({ 'X-API-KEY': null });
  });

  test('GET and DELETE send the payload as params (utils.py:31-35)', () => {
    expect(planGelatoRequest({ ...base, method: 'GET', payload: { a: 1 } })).toEqual({
      url: 'https://order.gelatoapis.com/v4/orders:quote',
      headers: { 'X-API-KEY': 'secret' },
      method: 'GET',
      params: { a: 1 },
    });
    expect(planGelatoRequest({ ...base, method: 'DELETE' }).params).toBeNull();
  });

  test('PATCH sends the payload as JSON (utils.py:33-34)', () => {
    expect(
      planGelatoRequest({ ...base, method: 'PATCH', payload: { orderType: 'order' } }),
    ).toEqual({
      url: 'https://order.gelatoapis.com/v4/orders:quote',
      headers: { 'X-API-KEY': 'secret' },
      method: 'PATCH',
      json: { orderType: 'order' },
    });
  });
});

describe('interpretGelatoResponse', () => {
  test('a valid response returns its JSON body (utils.py:39-45)', () => {
    expect(interpretGelatoResponse({ responseOk: true, body: { id: 1 } })).toEqual({
      kind: 'success',
      data: { id: 1 },
    });
  });

  test('an HTTP error carries the body message (utils.py:39-43)', () => {
    expect(
      interpretGelatoResponse({ responseOk: false, body: { message: 'Invalid API key' } }),
    ).toEqual({
      kind: 'http-error',
      message: 'Invalid API key',
      data: { message: 'Invalid API key' },
    });
  });

  test('a body without a message gives an empty one', () => {
    expect(interpretGelatoResponse({ responseOk: false, body: {} })).toEqual({
      kind: 'http-error',
      message: '',
      data: {},
    });
    expect(interpretGelatoResponse({ responseOk: false, body: 'not a dict' })).toEqual({
      kind: 'http-error',
      message: '',
      data: 'not a dict',
    });
  });

  test('connection and timeout errors share the message (utils.py:44-45)', () => {
    for (const networkError of ['connection', 'timeout'] as const) {
      expect(interpretGelatoResponse({ networkError })).toEqual({
        kind: 'connection-error',
        message: GELATO_CONNECTION_ERROR_MESSAGE,
      });
    }
  });
});
