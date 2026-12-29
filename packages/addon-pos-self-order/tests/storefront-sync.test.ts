import { describe, expect, test } from 'bun:test';

import {
  cancelOrderUsesBackend,
  confirmOrderNavigation,
  getNewOrderDefaults,
  isDynamicQrBlocked,
  kioskOrderingEnabled,
  kioskSessionStatusEffect,
  needsTableStandNumber,
  planStorefrontProducts,
  resolveCurrentTable,
  resolveCurrentTableIdentifier,
  selectCurrentOrder,
  selectDynamicQrOrdering,
  selectProductDisplayPrice,
  shouldInitializeMobileOrdering,
  shouldSendDraftOrder,
  shouldUpdateLastOrderChange,
} from '../storefront';

describe('storefront order flow and sync', () => {
  test('confirmOrder and createNewOrder decisions', () => {
    expect(
      needsTableStandNumber({
        service: 'table',
        isTakeaway: false,
        device: 'kiosk',
        tableStandNumber: '',
      }),
    ).toBe(true);
    expect(
      needsTableStandNumber({
        service: 'table',
        isTakeaway: true,
        device: 'kiosk',
        tableStandNumber: '',
      }),
    ).toBe(false);
    expect(
      confirmOrderNavigation({
        payAfter: 'meal',
        hasPaymentMethod: true,
        orderPriceIncl: 10,
        orderHasChanges: true,
        accessToken: 'tok',
      }),
    ).toEqual({ target: 'confirmation', screenMode: 'order', accessToken: 'tok' });
    expect(
      confirmOrderNavigation({
        payAfter: 'meal',
        hasPaymentMethod: true,
        orderPriceIncl: 10,
        orderHasChanges: false,
        accessToken: 'tok',
      }),
    ).toEqual({ target: 'payment' });
    expect(
      confirmOrderNavigation({
        payAfter: 'each',
        hasPaymentMethod: false,
        orderPriceIncl: 10,
        orderHasChanges: false,
        accessToken: 'tok',
      }),
    ).toEqual({ target: 'confirmation', screenMode: 'pay', accessToken: 'tok' });
    expect(
      getNewOrderDefaults({
        presetCount: 1,
        usePresets: true,
        defaultPresetId: 4,
        defaultPresetFiscalPositionId: 5,
        defaultPresetPricelistId: 6,
        configDefaultFiscalPositionId: 7,
        configPricelistId: 8,
      }),
    ).toEqual({ presetId: 4, fiscalPositionId: 5, pricelistId: 6 });
    expect(
      getNewOrderDefaults({
        presetCount: 2,
        usePresets: true,
        configDefaultFiscalPositionId: false,
        configPricelistId: 8,
      }),
    ).toEqual({ presetId: false, fiscalPositionId: false, pricelistId: 8 });
  });

  test('product categories include uncategorised only when allowed', () => {
    const templates = [
      { id: 1, posCategIds: [{ id: 10 }] },
      { id: 2, posCategIds: [] },
      { id: 3, posCategIds: [{ id: 10 }] },
    ];
    const plan = planStorefrontProducts({
      limitCategories: false,
      availableCategoryIds: [],
      allCategories: [{ id: 10, name: 'Food', sequence: 1 }],
      templates,
      specialTemplateIds: new Set([3]),
      configIfaceAvailableCategIds: [],
    });
    expect(plan.productsByCategIds['10']!.map((tpl) => tpl.id)).toEqual([1]);
    expect(plan.uncategorized).toMatchObject({ id: 0, name: 'Uncategorised', hourUntil: 24 });
    expect(plan.productsByCategIds['0']!.map((tpl) => tpl.id)).toEqual([2]);
    const limited = planStorefrontProducts({
      limitCategories: true,
      availableCategoryIds: [{ id: 10, name: 'Food' }],
      allCategories: [{ id: 10, name: 'Food' }],
      templates: [{ id: 2, posCategIds: [] }],
      specialTemplateIds: new Set(),
      configIfaceAvailableCategIds: [1],
    });
    expect(limited.uncategorized).toBeUndefined();
    expect(limited.productCategories.map((entry) => entry.id)).toEqual([10]);
  });

  test('mobile/kiosk initialization and table resolution', () => {
    expect(
      shouldInitializeMobileOrdering({
        accessToken: 'tok',
        isSelfSnoozed: false,
        mode: 'mobile',
        hasSession: true,
        hasTimingPresets: false,
      }),
    ).toBe(true);
    expect(
      shouldInitializeMobileOrdering({
        accessToken: 'tok',
        isSelfSnoozed: true,
        mode: 'mobile',
        hasSession: true,
        hasTimingPresets: true,
      }),
    ).toBe(false);
    expect(
      selectDynamicQrOrdering({
        orderIdentifier: 'tok',
        orderAccessToken: 'tok',
        orderState: 'draft',
      }),
    ).toEqual({ ordering: true, selectedOrderUuid: null, selectsOrder: true });
    expect(
      selectDynamicQrOrdering({
        orderIdentifier: 'tok',
        orderAccessToken: 'tok',
        orderState: 'paid',
      }),
    ).toEqual({ ordering: false, selectedOrderUuid: null, selectsOrder: false });
    expect(kioskOrderingEnabled(true, 'tok')).toBe(true);
    expect(kioskOrderingEnabled(false, 'tok')).toBe(false);
    expect(kioskSessionStatusEffect('closed')).toBe('closed');
    expect(kioskSessionStatusEffect('open')).toBe('reload');
    const table = { id: 1, identifier: 'T1' };
    const bound = { id: 2, identifier: 'T2' };
    expect(
      resolveCurrentTable({
        serviceMode: 'dynamic_qr',
        orderSelfOrderingTable: bound,
        orderTable: table,
        tables: [table, bound],
      }),
    ).toBe(bound);
    expect(
      resolveCurrentTableIdentifier({
        serviceMode: 'dynamic_qr',
        orderTable: table,
      }),
    ).toBe('T1');
    expect(
      resolveCurrentTable({
        serviceMode: 'table',
        tableIdentifierFromUrl: 'T1',
        tables: [table, bound],
      }),
    ).toBe(table);
    expect(isDynamicQrBlocked('dynamic_qr', false)).toBe(true);
    expect(isDynamicQrBlocked('table', false)).toBe(false);
    expect(
      cancelOrderUsesBackend({ mode: 'kiosk', hasPaymentMethod: true, orderIdIsNumber: true }),
    ).toBe(true);
    expect(shouldUpdateLastOrderChange('kiosk')).toBe(false);
    expect(shouldUpdateLastOrderChange('mobile')).toBe(true);
    expect(shouldSendDraftOrder({ changesCount: 0, hasTipLine: true, lineCount: 1 })).toBe(true);
    expect(shouldSendDraftOrder({ changesCount: 0, hasTipLine: false, lineCount: 1 })).toBe(false);
  });

  test('current order selection and product display price', () => {
    const orders = [
      { uuid: 'a', state: 'paid', amountTotal: 0, active: false },
      { uuid: 'b', state: 'draft', amountTotal: 5, active: true },
    ];
    expect(
      selectCurrentOrder({
        orders,
        selectedOrderUuid: 'a',
        isAvailable: (order) => order.active,
      }),
    ).toEqual({ order: orders[1], selectedOrderUuid: 'b', createNew: false });
    expect(
      selectCurrentOrder({ orders: [], selectedOrderUuid: null, isAvailable: () => false }),
    ).toEqual({ order: null, selectedOrderUuid: null, createNew: true });
    expect(
      selectProductDisplayPrice({
        orderPresetPricelistId: 2,
        configPricelistId: 1,
        ifaceTaxIncluded: 'total',
        taxesData: { total_included: 115, total_excluded: 100 },
      }),
    ).toEqual({ pricelistId: 2, displayPrice: 115 });
  });
});
