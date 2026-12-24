import { describe, expect, test } from 'bun:test';

import {
  autocompleteAddressResponse,
  changeReceiptImages,
  changeReceiptPrinterEligible,
  deletedOrderTokens,
  dynamicQrAuthorizationError,
  isDynamicQrTableLookup,
  isPosOrderAuthorized,
  isReceiptRequestAllowed,
  isTableRequired,
  kioskPaymentMethodActionError,
  kioskPaymentRequestSucceeds,
  orderPayloadTamperError,
  orderTokenNeedsRefresh,
  printerStatusShouldChange,
  shouldIncludeTableDraftOrder,
} from '../controllers';

const equal = (a: string, b: string) => a === b;

describe('controller authorization decisions', () => {
  // Sources: controllers/orders.py and test_self_order_controller.py.
  test('pos order token and table authorization', () => {
    const order = {
      exists: true,
      orderConfigId: 1,
      configId: 1,
      orderAccessToken: 'tok',
      suppliedAccessToken: 'tok',
      equal,
    };
    expect(isPosOrderAuthorized(order)).toBe(true);
    expect(isPosOrderAuthorized({ ...order, suppliedAccessToken: 'bad' })).toBe(false);
    expect(isPosOrderAuthorized({ ...order, orderConfigId: 2 })).toBe(false);
    expect(isPosOrderAuthorized({ ...order, exists: false })).toBe(false);
    expect(isPosOrderAuthorized({ ...order, suppliedAccessToken: null })).toBe(false);
    const tableBase = {
      mode: 'mobile',
      serviceMode: 'table',
      hasTable: false,
      usePresets: true,
      presetServiceAt: 'table',
      hasPreset: true,
    };
    expect(isTableRequired(tableBase)).toBe(true);
    expect(isTableRequired({ ...tableBase, hasTable: true })).toBe(false);
    expect(isTableRequired({ ...tableBase, mode: 'kiosk' })).toBe(false);
    expect(isTableRequired({ ...tableBase, presetServiceAt: 'counter' })).toBe(false);
    expect(isTableRequired({ ...tableBase, hasPreset: false })).toBe(true);
    expect(isDynamicQrTableLookup('dynamic_qr')).toBe(true);
    expect(isDynamicQrTableLookup('table')).toBe(false);
  });

  test('dynamic QR authorization messages and tamper check', () => {
    const base = {
      orderUuid: 'u',
      existingConfigId: 1,
      configId: 1,
      existingState: 'draft',
      existingAccessToken: 'tok',
      suppliedAccessToken: 'tok',
      equal,
    };
    expect(dynamicQrAuthorizationError(base)).toBeNull();
    expect(dynamicQrAuthorizationError({ ...base, orderUuid: null })).toBe(
      'Self-order is disabled for this table; scan the QR code provided by the staff',
    );
    expect(dynamicQrAuthorizationError({ ...base, existingConfigId: 2 })).toContain(
      'Self-order is disabled',
    );
    expect(dynamicQrAuthorizationError({ ...base, existingState: 'paid' })).toBe(
      'This order has already been paid; ask our staff for a new QR code',
    );
    expect(dynamicQrAuthorizationError({ ...base, suppliedAccessToken: 'bad' })).toBe(
      'Invalid order access token',
    );
    expect(dynamicQrAuthorizationError({ ...base, suppliedAccessToken: null })).toBe(
      'Invalid order access token',
    );
    expect(orderPayloadTamperError({ orderId: 5, orderUuid: 'u', exists: false })).toContain(
      'tampered payload',
    );
    expect(orderPayloadTamperError({ orderId: 5, orderUuid: 'u', exists: true })).toBeNull();
    expect(orderPayloadTamperError({ orderId: null, orderUuid: 'u', exists: false })).toBeNull();
  });

  test('order access tokens, table drafts and refresh decisions', () => {
    expect(
      shouldIncludeTableDraftOrder({
        tableIdentifier: 'T1',
        hasTable: true,
        serviceMode: 'table',
        payAfter: 'meal',
      }),
    ).toBe(true);
    expect(
      shouldIncludeTableDraftOrder({
        tableIdentifier: 'unknown',
        hasTable: false,
        serviceMode: 'table',
        payAfter: 'meal',
      }),
    ).toBe(false);
    expect(deletedOrderTokens(['a', 'b', 'b'], ['a'])).toEqual(['b']);
    expect(
      orderTokenNeedsRefresh({
        orderWriteDate: '2026-01-02 00:00:00',
        tokenWriteDate: '2026-01-01 00:00:00',
        orderState: 'draft',
        tokenState: 'draft',
      }),
    ).toBe(true);
    expect(
      orderTokenNeedsRefresh({
        orderWriteDate: '2026-01-01 00:00:00',
        tokenWriteDate: '2026-01-02 00:00:00',
        orderState: 'cancel',
        tokenState: 'draft',
      }),
    ).toBe(true);
    expect(
      orderTokenNeedsRefresh({
        orderWriteDate: '2026-01-01 00:00:00',
        tokenWriteDate: '2026-01-02 00:00:00',
        orderState: 'draft',
        tokenState: 'draft',
      }),
    ).toBe(false);
  });

  test('receipt request, printer, payment and autocomplete decisions', () => {
    const receipt = {
      exists: true,
      orderAccessToken: 'tok',
      state: 'paid',
      suppliedAccessToken: 'tok',
      equal,
    };
    expect(isReceiptRequestAllowed(receipt)).toBe(true);
    expect(isReceiptRequestAllowed({ ...receipt, state: 'draft' })).toBe(false);
    expect(isReceiptRequestAllowed({ ...receipt, suppliedAccessToken: 'bad' })).toBe(false);
    expect(isReceiptRequestAllowed({ ...receipt, orderAccessToken: false })).toBe(false);
    expect(changeReceiptPrinterEligible('80', ['<html>'])).toBe(true);
    expect(changeReceiptPrinterEligible('58', ['<html>'])).toBe(false);
    expect(changeReceiptPrinterEligible('80', [])).toBe(false);
    expect(changeReceiptImages(['a', 'b'])).toEqual(['a', 'b']);
    expect(changeReceiptImages(['a', null])).toEqual([]);
    expect(changeReceiptImages([])).toEqual([]);
    expect(printerStatusShouldChange(false, true)).toBe(true);
    expect(printerStatusShouldChange(true, true)).toBe(false);
    expect(
      kioskPaymentRequestSucceeds({
        hasPayment: true,
        hasPaymentProvider: true,
        anyPaymentUsesMethod: true,
      }),
    ).toBe(true);
    expect(
      kioskPaymentRequestSucceeds({
        hasPayment: false,
        hasPaymentProvider: true,
        anyPaymentUsesMethod: true,
      }),
    ).toBe(false);
    const actionBase = {
      mode: 'kiosk',
      action: 'send_payment_cancel',
      allowedActions: ['send_payment_cancel'],
      args: [],
      paymentMethodExistsInConfig: true,
    };
    expect(kioskPaymentMethodActionError(actionBase)).toBeNull();
    expect(kioskPaymentMethodActionError({ ...actionBase, mode: 'mobile' })).toEqual({
      status: 403,
      message: 'Method only allowed in kiosk mode',
    });
    expect(kioskPaymentMethodActionError({ ...actionBase, args: [[1, 2]] })).toEqual({
      status: 400,
      message: 'Only one payment method ID should be provided',
    });
    expect(
      kioskPaymentMethodActionError({
        ...actionBase,
        args: [[1]],
        paymentMethodExistsInConfig: false,
      }),
    ).toEqual({ status: 404, message: 'Payment method not found in config' });
    expect(kioskPaymentMethodActionError({ ...actionBase, action: 'refund' })).toEqual({
      status: 403,
      message: "Method 'refund' is forbidden in the self order kiosk",
    });
    expect(autocompleteAddressResponse(false, { results: [1] })).toEqual({ results: [] });
    expect(autocompleteAddressResponse(true, { results: [1] })).toEqual({ results: [1] });
  });
});
