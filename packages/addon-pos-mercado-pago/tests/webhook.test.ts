import { describe, expect, it } from 'bun:test';

import {
  buildMercadoPagoWebhookNotification,
  buildMercadoPagoWebhookSignatureTemplate,
  computeMercadoPagoWebhookSignature,
  parseMercadoPagoExternalReference,
  parseMercadoPagoSignature,
  parseMercadoPagoWebhook,
  resolveMercadoPagoWebhookRoute,
  verifyMercadoPagoWebhookSignature,
} from '../index';

const SESSION_ID = 7;
const PAYMENT_METHOD_ID = 42;
const CONFIG_ID = 3;
const ORDER_UUID = 'aaaa1111-bbbb-2222-cccc-3333dddd4444';
const EXT_REF = `${SESSION_ID}_${PAYMENT_METHOD_ID}_${ORDER_UUID}`;

function signedHeaders(input: {
  secret?: string;
  dataId: string;
  requestId?: string;
  ts?: string;
}): { xRequestId: string; xSignature: string; ts: string; v1: string } {
  const secret = input.secret ?? 'secret-test';
  const requestId = input.requestId ?? 'req-1';
  const ts = input.ts ?? '1700000000';
  const template = buildMercadoPagoWebhookSignatureTemplate({
    dataId: input.dataId,
    xRequestId: requestId,
    ts,
  });
  const v1 = computeMercadoPagoWebhookSignature(secret, template);
  return { xRequestId: requestId, ts, v1, xSignature: `ts=${ts},v1=${v1}` };
}

describe('mercado pago webhook parsing', () => {
  it('parses signature fields', () => {
    expect(parseMercadoPagoSignature('ts=1700000000,v1=deadbeef')).toEqual({
      ts: '1700000000',
      v1: 'deadbeef',
    });
    expect(parseMercadoPagoSignature('v1=deadbeef')).toBeNull();
  });

  it('parses a valid external reference', () => {
    expect(parseMercadoPagoExternalReference(EXT_REF)).toEqual({
      sessionId: SESSION_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
      orderUuid: ORDER_UUID,
    });
    expect(parseMercadoPagoExternalReference('bad')).toBeNull();
  });

  it('accepts a valid webhook request', () => {
    const dataId = 'ORD01J67CQQH5904WDBVZEM4JMEP3';
    const headers = signedHeaders({ dataId });
    const result = parseMercadoPagoWebhook({
      headers: { xRequestId: headers.xRequestId, xSignature: headers.xSignature },
      queryDataId: dataId,
      body: {
        type: 'order',
        action: 'order.processed',
        data: { id: dataId, external_reference: EXT_REF, status: 'processed' },
      },
    });
    expect(result).toEqual({
      ok: true,
      xRequestId: 'req-1',
      ts: headers.ts,
      v1: headers.v1,
      dataId,
      externalReference: {
        sessionId: SESSION_ID,
        paymentMethodId: PAYMENT_METHOD_ID,
        orderUuid: ORDER_UUID,
      },
    });
  });

  it('rejects missing request id, missing signature and bad signature format', () => {
    expect(parseMercadoPagoWebhook({ headers: {}, body: {}, queryDataId: 'x' })).toMatchObject({
      ok: false,
      status: 400,
      reason: 'missing-x-request-id',
    });
    expect(
      parseMercadoPagoWebhook({
        headers: { xRequestId: 'req-1' },
        body: {},
        queryDataId: 'x',
      }),
    ).toMatchObject({ ok: false, status: 400, reason: 'missing-x-signature' });
    expect(
      parseMercadoPagoWebhook({
        headers: { xRequestId: 'req-1', xSignature: 'ts=1' },
        body: {},
        queryDataId: 'x',
      }),
    ).toMatchObject({ ok: false, status: 400, reason: 'bad-signature-format' });
  });

  it('rejects missing/malformed data and unsupported types', () => {
    const headers = signedHeaders({ dataId: 'ORD1' });
    const base = {
      headers: { xRequestId: headers.xRequestId, xSignature: headers.xSignature },
      queryDataId: 'ORD1',
    };
    expect(parseMercadoPagoWebhook({ ...base, body: null })).toMatchObject({
      ok: false,
      status: 400,
      reason: 'missing-or-malformed-data',
    });
    expect(
      parseMercadoPagoWebhook({ ...base, body: { type: 'payment', data: { id: '1' } } }),
    ).toMatchObject({
      ok: false,
      status: 400,
      reason: 'missing-or-malformed-data',
    });
  });

  it('rejects missing or malformed external reference', () => {
    const headers = signedHeaders({ dataId: 'ORD1' });
    const result = parseMercadoPagoWebhook({
      headers: { xRequestId: headers.xRequestId, xSignature: headers.xSignature },
      queryDataId: 'ORD1',
      body: { type: 'order', data: { id: 'ORD1' } },
    });
    expect(result).toMatchObject({
      ok: false,
      status: 400,
      reason: 'missing-or-malformed-external-reference',
    });
  });
});

describe('mercado pago webhook signature', () => {
  it('verifies a valid signature using the lowercased query data.id', () => {
    const queryDataId = 'ORDTST01KSQRHE278QE8Z79RENQMJ58M';
    const headers = signedHeaders({ dataId: queryDataId, secret: 'secret-test' });
    expect(
      verifyMercadoPagoWebhookSignature({
        secretKey: 'secret-test',
        dataId: queryDataId,
        xRequestId: headers.xRequestId,
        ts: headers.ts,
        v1: headers.v1,
      }),
    ).toBe(true);
  });

  it('uses the query data.id, not the body id (Odoo signs the query param)', () => {
    const queryDataId = 'ORDTST01KSQRHE278QE8Z79RENQMJ58M';
    const bodyId = 'ORD01UNRELATEDBODYID';
    const headers = signedHeaders({ dataId: queryDataId, secret: 'secret-test' });
    expect(
      verifyMercadoPagoWebhookSignature({
        secretKey: 'secret-test',
        dataId: queryDataId,
        xRequestId: headers.xRequestId,
        ts: headers.ts,
        v1: headers.v1,
      }),
    ).toBe(true);
    expect(
      verifyMercadoPagoWebhookSignature({
        secretKey: 'secret-test',
        dataId: bodyId,
        xRequestId: headers.xRequestId,
        ts: headers.ts,
        v1: headers.v1,
      }),
    ).toBe(false);
  });

  it('rejects a bad signature', () => {
    expect(
      verifyMercadoPagoWebhookSignature({
        secretKey: 'secret-test',
        dataId: 'ORD01TEST',
        xRequestId: 'req-1',
        ts: '1700000000',
        v1: 'deadbeef',
      }),
    ).toBe(false);
  });
});

describe('mercado pago webhook routing', () => {
  it('routes a valid session and mercado pago method to a notification', () => {
    const result = resolveMercadoPagoWebhookRoute({
      externalReference: {
        sessionId: SESSION_ID,
        paymentMethodId: PAYMENT_METHOD_ID,
        orderUuid: ORDER_UUID,
      },
      session: {
        exists: true,
        state: 'opened',
        configId: CONFIG_ID,
        paymentMethodIds: [PAYMENT_METHOD_ID],
      },
      paymentMethod: { id: PAYMENT_METHOD_ID, paymentProvider: 'mercado_pago' },
    });
    expect(result).toEqual({
      ok: true,
      sessionConfigId: CONFIG_ID,
      paymentMethodId: PAYMENT_METHOD_ID,
    });
    if (result.ok) {
      expect(buildMercadoPagoWebhookNotification(result)).toEqual({
        payment_method_id: PAYMENT_METHOD_ID,
        config_id: CONFIG_ID,
      });
    }
  });

  it('acknowledges an invalid or closed session', () => {
    expect(
      resolveMercadoPagoWebhookRoute({
        externalReference: {
          sessionId: 99,
          paymentMethodId: PAYMENT_METHOD_ID,
          orderUuid: ORDER_UUID,
        },
        session: null,
        paymentMethod: null,
      }),
    ).toEqual({ ok: false, status: 200, reason: 'invalid-session' });
    expect(
      resolveMercadoPagoWebhookRoute({
        externalReference: {
          sessionId: SESSION_ID,
          paymentMethodId: PAYMENT_METHOD_ID,
          orderUuid: ORDER_UUID,
        },
        session: {
          exists: true,
          state: 'closed',
          configId: CONFIG_ID,
          paymentMethodIds: [PAYMENT_METHOD_ID],
        },
        paymentMethod: { id: PAYMENT_METHOD_ID, paymentProvider: 'mercado_pago' },
      }),
    ).toEqual({ ok: false, status: 200, reason: 'invalid-session' });
  });

  it('acknowledges an invalid or non-mercado-pago payment method', () => {
    expect(
      resolveMercadoPagoWebhookRoute({
        externalReference: { sessionId: SESSION_ID, paymentMethodId: 999, orderUuid: ORDER_UUID },
        session: {
          exists: true,
          state: 'opened',
          configId: CONFIG_ID,
          paymentMethodIds: [PAYMENT_METHOD_ID],
        },
        paymentMethod: null,
      }),
    ).toEqual({ ok: false, status: 200, reason: 'invalid-payment-method' });
    expect(
      resolveMercadoPagoWebhookRoute({
        externalReference: {
          sessionId: SESSION_ID,
          paymentMethodId: PAYMENT_METHOD_ID,
          orderUuid: ORDER_UUID,
        },
        session: {
          exists: true,
          state: 'opened',
          configId: CONFIG_ID,
          paymentMethodIds: [PAYMENT_METHOD_ID],
        },
        paymentMethod: { id: PAYMENT_METHOD_ID, paymentProvider: 'adyen' },
      }),
    ).toEqual({ ok: false, status: 200, reason: 'invalid-payment-method' });
  });
});
