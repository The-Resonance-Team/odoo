import { describe, expect, test } from 'bun:test';

import {
  buildSelfOrderCheckResult,
  constantTimeEqual,
  filterPaymentResultOrderFields,
  getOrderPrices,
  getSelfOrderFloatingName,
  orderSourceForDevice,
  resolveSelfOrderPricingSource,
  resolveSignedSelfPartnerId,
  shouldAttachSelfOrderReceipt,
  shouldSendSelfOrderReceipt,
  shouldSendToPreparation,
  signedSelfPartnerId,
  validateSelfOrderPreset,
} from '../orders';
import { orderPayloadTamperError } from '../controllers';

describe('partner tokens, order flow and receipts', () => {
  test('signed partner tokens are config-scoped and constant-time compared', () => {
    const tokenFor = (configId: number) => (partnerId: number) => `sig-${configId}-${partnerId}`;
    const signed = signedSelfPartnerId(7, tokenFor(1)(7));
    expect(resolveSignedSelfPartnerId(signed, tokenFor(1))).toBe(7);
    expect(resolveSignedSelfPartnerId(signed, tokenFor(2))).toBeNull();
    const signature = signed.split('-').slice(1).join('-');
    expect(resolveSignedSelfPartnerId(`8-${signature}`, tokenFor(1))).toBeNull();
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });

  test('floating names match test_self_order_tracking_number_*', () => {
    const base = {
      deviceType: 'kiosk',
      trackingNumber: 1,
      hasTable: false,
      serviceMode: 'counter',
    };
    expect(getSelfOrderFloatingName({ ...base, tableStandNumber: 3 })).toBe('Table tracker 3');
    expect(getSelfOrderFloatingName(base)).toBe('Kiosk Order 1');
    expect(
      getSelfOrderFloatingName({
        ...base,
        deviceType: 'mobile',
        floatingOrderName: 'Bob',
      }),
    ).toBe('Bob');
    expect(getSelfOrderFloatingName({ ...base, deviceType: 'mobile' })).toBe('Self-Order 1');
    expect(
      getSelfOrderFloatingName({
        ...base,
        deviceType: 'mobile',
        hasTable: true,
        tableNumber: 5,
        trackingNumber: 7,
        serviceMode: 'dynamic_qr',
      }),
    ).toBe('T 5 - 7');
    expect(
      getSelfOrderFloatingName({
        ...base,
        deviceType: 'mobile',
        hasTable: true,
        tableNumber: 5,
        serviceMode: 'table',
      }),
    ).toBe('Self-Order T 5');
  });

  test('preset validation and pricing source', () => {
    expect(validateSelfOrderPreset({ usePresets: true, hasPreset: false })).toBe('Invalid preset');
    expect(
      validateSelfOrderPreset({
        usePresets: true,
        hasPreset: true,
        presetAvailableInSelf: false,
        isDefaultPreset: false,
        presetAvailableInConfig: true,
      }),
    ).toBe('Preset is not available in self-ordering');
    expect(
      validateSelfOrderPreset({
        usePresets: true,
        hasPreset: true,
        presetAvailableInSelf: true,
        presetAvailableInConfig: false,
      }),
    ).toBe('Preset is not available in this configuration');
    expect(
      resolveSelfOrderPricingSource({
        hasPreset: true,
        presetFiscalPositionId: 3,
        presetPricelistId: 4,
        configDefaultFiscalPositionId: 5,
        configPricelistId: 6,
      }),
    ).toEqual({ fiscalPositionId: 3, pricelistId: 4 });
    expect(
      resolveSelfOrderPricingSource({
        hasPreset: false,
        configDefaultFiscalPositionId: 5,
        configPricelistId: 6,
      }),
    ).toEqual({ fiscalPositionId: 5, pricelistId: 6 });
    expect(orderSourceForDevice('kiosk')).toBe('kiosk');
    expect(orderSourceForDevice('mobile')).toBe('mobile');
  });

  test('check result carries sanitized order values and table rules', () => {
    const input = {
      order: { id: 9, uuid: 'u', amount_total: 10, email: 'order@x', mobile: '111' },
      deviceType: 'mobile',
      companyId: 1,
      sessionId: 2,
      pricelistId: 3,
      fiscalPositionId: 4,
      presetId: 5,
      partner: { id: 6, email: 'p@x', phone: '222' },
      floatingOrderName: 'Self-Order 1',
      lines: [['l']],
      paymentLines: [],
      dateOrder: '2026-01-01 10:00:00',
      mode: 'mobile',
      serviceMode: 'table',
      payAfter: 'meal',
      table: { id: 77 },
    };
    const result = buildSelfOrderCheckResult(input);
    expect(result).toMatchObject({
      id: 9,
      amount_total: 10,
      source: 'mobile',
      email: 'p@x',
      mobile: '222',
      partner_id: 6,
      state: 'draft',
      self_ordering_table_id: 77,
      table_id: 77,
      relations_uuid_mapping: {},
    });
    expect(buildSelfOrderCheckResult({ ...input, payAfter: 'each' }).table_id).toBeUndefined();
    expect(buildSelfOrderCheckResult({ ...input, mode: 'kiosk', deviceType: 'kiosk' }).source).toBe(
      'kiosk',
    );
  });

  test('receipt, preparation and payment-result decisions', () => {
    expect(
      shouldSendSelfOrderReceipt({ state: 'paid', email: 'a@b', presetMailTemplateId: 1 }),
    ).toBe(true);
    expect(
      shouldSendSelfOrderReceipt({ state: 'draft', email: 'a@b', presetMailTemplateId: 1 }),
    ).toBe(false);
    expect(
      shouldSendSelfOrderReceipt({ state: 'done', email: false, presetMailTemplateId: 1 }),
    ).toBe(false);
    expect(shouldAttachSelfOrderReceipt({ state: 'paid', ticketImage: 'img' })).toBe(true);
    expect(shouldAttachSelfOrderReceipt({ state: 'paid', ticketImage: false })).toBe(false);
    expect(filterPaymentResultOrderFields(['id', 'partner_id', 'amount_total'])).toEqual([
      'id',
      'amount_total',
    ]);
    expect(
      shouldSendToPreparation({
        payAfter: 'meal',
        source: 'mobile',
        hasValidSelfPaymentMethod: true,
        baseShouldSend: false,
      }),
    ).toBe(true);
    expect(
      shouldSendToPreparation({
        payAfter: 'each',
        source: 'mobile',
        hasValidSelfPaymentMethod: false,
        baseShouldSend: false,
      }),
    ).toBe(true);
    expect(
      shouldSendToPreparation({
        payAfter: 'each',
        source: 'mobile',
        hasValidSelfPaymentMethod: true,
        baseShouldSend: false,
      }),
    ).toBe(false);
    expect(getOrderPrices([{ price_subtotal: 2, price_subtotal_incl: 3 }])).toEqual({
      amountTotal: 3,
      amountUntaxed: 2,
    });
    expect(orderPayloadTamperError({ orderId: 5, orderUuid: 'u', exists: false })).toContain(
      'tampered payload',
    );
    expect(orderPayloadTamperError({ orderId: null, orderUuid: 'u', exists: false })).toBeNull();
  });
});
