import { describe, expect, it } from 'bun:test';

import {
  buildMercadoPagoHeaders,
  buildMercadoPagoUrl,
  mercadoPagoConnectionErrorMessage,
  mercadoPagoDecodeErrorMessage,
  mercadoPagoErrorResponse,
  normalizeMercadoPagoResponse,
} from '../index';

describe('mercado pago request', () => {
  it('builds the full API URL', () => {
    expect(buildMercadoPagoUrl('/v1/orders')).toBe('https://api.mercadopago.com/v1/orders');
    expect(buildMercadoPagoUrl('/terminals/v1/list')).toBe(
      'https://api.mercadopago.com/terminals/v1/list',
    );
  });

  it('builds auth headers and adds idempotency key when requested', () => {
    expect(buildMercadoPagoHeaders({ bearerToken: 'APP_USR-test' })).toEqual({
      Authorization: 'Bearer APP_USR-test',
    });
    expect(
      buildMercadoPagoHeaders({ bearerToken: 'APP_USR-test', idempotencyKey: 'uuid-1' }),
    ).toEqual({
      Authorization: 'Bearer APP_USR-test',
      'X-Idempotency-Key': 'uuid-1',
    });
  });

  it('normalizes 204 or empty body to an empty object', () => {
    expect(normalizeMercadoPagoResponse({ status: 204, bodyText: '' })).toEqual({});
    expect(normalizeMercadoPagoResponse({ status: 200, bodyText: '' })).toEqual({});
  });

  it('parses JSON response bodies', () => {
    expect(normalizeMercadoPagoResponse({ status: 200, bodyText: '{"id":"ORD1"}' })).toEqual({
      id: 'ORD1',
    });
  });

  it('maps errors to Odoo response shapes', () => {
    expect(mercadoPagoConnectionErrorMessage('timeout')).toBe('timeout');
    expect(mercadoPagoDecodeErrorMessage('bad json')).toBe(
      'Cannot decode Mercado Pago POS response. Error: bad json',
    );
    expect(mercadoPagoErrorResponse('boom')).toEqual({ errorMessage: 'boom' });
  });
});
