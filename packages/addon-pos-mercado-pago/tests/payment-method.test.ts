import { describe, expect, it } from 'bun:test';

import {
  MERCADO_PAGO_PLATFORM_ID,
  appendMercadoPagoProvider,
  appendMercadoPagoSelfOrderActions,
  buildForcePdvPayload,
  buildMercadoPagoOrderPayload,
  canAccessMercadoPago,
  computeMercadoPagoWebhookEndpoint,
  extractMercadoPagoPaymentId,
  findMercadoPagoTerminal,
  isForcePdvSuccess,
  planMercadoPagoRefund,
  shouldResolveTerminalOnWrite,
} from '../index';

describe('mercado pago payment method', () => {
  it('appends the mercado pago provider and self-order actions', () => {
    expect(appendMercadoPagoProvider([['adyen', 'Adyen']])).toEqual([
      ['adyen', 'Adyen'],
      ['mercado_pago', 'Mercado Pago'],
    ]);
    expect(appendMercadoPagoSelfOrderActions(['other'])).toEqual([
      'other',
      'mp_order_create',
      'mp_order_get',
    ]);
  });

  it('checks POS user access', () => {
    expect(canAccessMercadoPago(true)).toBe(true);
    expect(canAccessMercadoPago(false)).toBe(false);
  });

  it('computes the webhook endpoint from the base URL', () => {
    expect(computeMercadoPagoWebhookEndpoint('https://example.com')).toBe(
      'https://example.com/pos_mercado_pago/notification',
    );
  });

  it('builds the force-PDV payload and validates its response', () => {
    expect(buildForcePdvPayload('TERM123')).toEqual({
      terminals: [{ id: 'TERM123', operating_mode: 'PDV' }],
    });
    expect(isForcePdvSuccess({ terminals: [{ operating_mode: 'PDV' }] })).toBe(true);
    expect(isForcePdvSuccess({ terminals: [{ operating_mode: 'STANDALONE' }] })).toBe(false);
    expect(isForcePdvSuccess({})).toBe(false);
  });

  it('builds the order payload with injected terminal, integrator and expiration', () => {
    const payload = buildMercadoPagoOrderPayload(
      {
        type: 'point',
        external_reference: '1_2_aaaa-bbbb-cccc-dddd-eeeeffff0000',
        transactions: { payments: [{ amount: '12.50' }] },
      },
      'PAX_A910__SMARTPOS0123456789',
    );

    expect(payload.config).toEqual({ point: { terminal_id: 'PAX_A910__SMARTPOS0123456789' } });
    expect(payload.integration_data).toEqual({ platform_id: MERCADO_PAGO_PLATFORM_ID });
    expect(payload.expiration_time).toBe('PT30M');
    expect(payload.type).toBe('point');
    expect(payload.transactions).toEqual({ payments: [{ amount: '12.50' }] });
  });

  it('plans a total refund as an empty body', () => {
    expect(planMercadoPagoRefund({ orderId: 'ORD01TEST', amount: null })).toEqual({
      kind: 'total',
      body: {},
    });
  });

  it('plans a partial refund using the first order payment id', () => {
    expect(
      planMercadoPagoRefund({
        orderId: 'ORD01TEST',
        amount: '12.50',
        order: {
          transactions: { payments: [{ id: 'PAY01ABC', amount: '50.00', status: 'processed' }] },
        },
      }),
    ).toEqual({
      kind: 'partial',
      body: { transactions: [{ id: 'PAY01ABC', amount: '12.50' }] },
    });
  });

  it('returns an error when a partial refund has no original payment', () => {
    expect(planMercadoPagoRefund({ orderId: 'ORD01TEST', amount: '12.50', order: {} })).toEqual({
      kind: 'missing-payment',
      errorMessage: 'Original Mercado Pago payment not found on order ORD01TEST',
    });
  });

  it('extracts payment id only when present', () => {
    expect(extractMercadoPagoPaymentId({})).toBeNull();
    expect(extractMercadoPagoPaymentId({ transactions: { payments: [] } })).toBeNull();
    expect(extractMercadoPagoPaymentId({ transactions: { payments: [{ id: 'P1' }] } })).toBe('P1');
  });

  it('finds a terminal by serial number substring', () => {
    const response = {
      data: {
        terminals: [
          { id: 'PAX_A910__SMARTPOS0123456789', operating_mode: 'PDV' },
          { id: 'PAX_A910__SMARTPOS9999999999', operating_mode: 'STANDALONE' },
        ],
      },
      paging: { total: 2, offset: 0, limit: 50 },
    };
    expect(findMercadoPagoTerminal(response, '0123456789')).toEqual({
      ok: true,
      terminalId: 'PAX_A910__SMARTPOS0123456789',
    });
  });

  it('rejects a bad token or unknown terminal serial', () => {
    expect(findMercadoPagoTerminal({}, '0123')).toEqual({ ok: false, reason: 'token-rejected' });
    expect(findMercadoPagoTerminal({ data: {} }, '0123')).toEqual({
      ok: false,
      reason: 'token-rejected',
    });
    expect(findMercadoPagoTerminal({ data: { terminals: [{ id: 'OTHER' }] } }, '0123')).toEqual({
      ok: false,
      reason: 'terminal-not-registered',
    });
  });

  it('resolves terminal on write only for token or serial changes', () => {
    expect(shouldResolveTerminalOnWrite({ mp_id_point_smart: '1' })).toBe(true);
    expect(shouldResolveTerminalOnWrite({ mp_bearer_token: 'tok' })).toBe(true);
    expect(shouldResolveTerminalOnWrite({ name: 'x' })).toBe(false);
  });
});
