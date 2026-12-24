import { describe, expect, test } from 'bun:test';

import {
  customerCountOnTable,
  defaultPage,
  findDirectSaleOrder,
  findTable,
  findTableAssignmentCandidate,
  firstPage,
  floatingNameForSync,
  isConfigShareable,
  prepareOrderTransferDecision,
  redistributeGuestCount,
  rootTableForUi,
  shouldAskGuestCount,
  shouldCreatePendingOrder,
  shouldInheritSelectedTable,
  shouldSelectPreset,
} from '../index';

// Odoo sources: services/pos_store.js and the restaurant patches of the
// product screen, action pad, order summary and payment lines.

const basePage = { page: 'ProductScreen', params: { a: 1 } };
describe('pages', () => {
  test('first page', () => {
    expect(firstPage({ page: 'LoginScreen', params: {} }, basePage, true)).toEqual({
      page: 'LoginScreen',
      params: {},
    });
    expect(firstPage(basePage, basePage, true)).toBe(basePage);
    expect(firstPage({ page: 'LoginScreen', params: {} }, basePage, false)).toEqual({
      page: 'LoginScreen',
      params: {},
    });
  });

  test('default page is the floor screen in table mode', () => {
    expect(defaultPage(basePage, true, 'tables')).toEqual({ page: 'FloorScreen', params: {} });
    expect(defaultPage(basePage, true, 'register')).toBe(basePage);
    expect(defaultPage(basePage, false, 'tables')).toBe(basePage);
  });
});

describe('config', () => {
  test('a restaurant config is shareable between devices', () => {
    expect(isConfigShareable(false, true)).toBe(true);
    expect(isConfigShareable(false, false)).toBe(false);
    expect(isConfigShareable(true, false)).toBe(true);
  });
});

describe('presets and names', () => {
  test('preset selection', () => {
    expect(shouldSelectPreset(true, 2)).toBe(true);
    expect(shouldSelectPreset(true, 1)).toBe(false);
    expect(shouldSelectPreset(false, 3)).toBe(false);
  });

  test('floating name before sync', () => {
    expect(
      floatingNameForSync({
        hasTable: false,
        floatingOrderName: null,
        floatingOrderNameGetter: 'John',
        posReference: 'REF',
      }),
    ).toBe('John');
    expect(
      floatingNameForSync({
        hasTable: false,
        floatingOrderName: null,
        floatingOrderNameGetter: null,
        posReference: 'REF',
      }),
    ).toBe('REF');
    expect(
      floatingNameForSync({
        hasTable: true,
        floatingOrderName: null,
        floatingOrderNameGetter: 'John',
        posReference: 'REF',
      }),
    ).toBeNull();
    expect(
      floatingNameForSync({
        hasTable: false,
        floatingOrderName: 'Kept',
        floatingOrderNameGetter: 'John',
        posReference: 'REF',
      }),
    ).toBe('Kept');
  });
});

describe('orders from the UI', () => {
  test('a new order inherits the displayed table only in the described case', () => {
    const base = {
      isRestaurant: true,
      screen: 'ProductScreen',
      hasTableId: false,
      isRefund: false,
      currentOrderFinalized: true,
      hasSelectedTable: true,
    };
    expect(shouldInheritSelectedTable(base)).toBe(true);
    expect(shouldInheritSelectedTable({ ...base, hasTableId: true })).toBe(false);
    expect(shouldInheritSelectedTable({ ...base, isRefund: true })).toBe(false);
    expect(shouldInheritSelectedTable({ ...base, currentOrderFinalized: false })).toBe(false);
    expect(shouldInheritSelectedTable({ ...base, screen: 'PaymentScreen' })).toBe(false);
    expect(shouldInheritSelectedTable({ ...base, isRestaurant: false })).toBe(false);
  });

  test('find a table by number, current floor first', () => {
    const floor = [{ id: 1, tableNumber: 5 }];
    const all = [
      { id: 2, tableNumber: 5 },
      { id: 3, tableNumber: 6 },
    ];
    expect(findTable('5', floor, all)?.id).toBe(1);
    expect(findTable('6', floor, all)?.id).toBe(3);
    expect(findTable('9', floor, all)).toBeUndefined();
    expect(findTable(6, [], all)?.id).toBe(3);
  });

  test('root table for the UI follows parents', () => {
    const byId = (id: number) =>
      ({ 1: { id: 1 }, 2: { id: 2, parentId: 1 }, 3: { id: 3, parentId: 2 } })[id];
    expect(rootTableForUi({ id: 3, parentId: 2 }, byId)).toEqual({ id: 1 });
    expect(rootTableForUi({ id: 1 }, byId)).toEqual({ id: 1 });
  });

  test('transfer decision', () => {
    expect(
      prepareOrderTransferDecision({
        destinationRootTableId: 1,
        originalTableId: 1,
        destinationHasOrders: true,
      }),
    ).toBe('same-table');
    expect(
      prepareOrderTransferDecision({
        destinationRootTableId: 2,
        originalTableId: 1,
        destinationHasOrders: false,
      }),
    ).toBe('move');
    expect(
      prepareOrderTransferDecision({
        destinationRootTableId: 2,
        originalTableId: 1,
        destinationHasOrders: true,
      }),
    ).toBe('merge');
    expect(
      prepareOrderTransferDecision({
        destinationRootTableId: 2,
        originalTableId: null,
        destinationHasOrders: true,
      }),
    ).toBe('merge');
  });

  test('customer count of a table sums non finalized orders', () => {
    expect(
      customerCountOnTable([
        { finalized: false, customerCount: 3 },
        { finalized: true, customerCount: 5 },
        { finalized: false, customerCount: 2 },
      ]),
    ).toBe(5);
  });

  test('pending order decision', () => {
    expect(shouldCreatePendingOrder(false, 0, false)).toBe(false);
    expect(shouldCreatePendingOrder(false, 1, false)).toBe(true);
    expect(shouldCreatePendingOrder(false, 0, true)).toBe(true);
    expect(shouldCreatePendingOrder(true, 0, false)).toBe(true);
  });

  test('table assignment reuses an eligible empty order', () => {
    const orders = [
      { tableId: 4, finalized: false, lineCount: 0, isSynced: false },
      { tableId: null, finalized: false, lineCount: 1, isSynced: false },
      { tableId: null, finalized: false, lineCount: 0, isSynced: true },
      { tableId: null, finalized: false, lineCount: 0, isSynced: false, presetId: 8 },
      { tableId: null, finalized: false, lineCount: 0, isSynced: false, presetId: 7 },
    ];
    expect(findTableAssignmentCandidate(orders, 7)).toBe(orders[4]);
    expect(findTableAssignmentCandidate(orders, 8)).toBe(orders[3]);
    expect(findTableAssignmentCandidate([orders[0]], 7)).toBeUndefined();
  });

  test('direct sale order reuse', () => {
    const orders = [
      { isDirectSale: true, isSynced: true },
      { isDirectSale: false, isSynced: false },
      { isDirectSale: true, isSynced: false },
    ];
    expect(findDirectSaleOrder(orders)).toBe(orders[2]);
    expect(findDirectSaleOrder([orders[0]])).toBeUndefined();
  });
});

describe('guest count flow', () => {
  test('ask once per order when the preset requires it', () => {
    const base = {
      finalized: false,
      isRestaurant: true,
      isRefund: false,
      usePresets: true,
      presetUseGuest: true,
      guestSetted: false,
    };
    expect(shouldAskGuestCount(base)).toBe(true);
    expect(shouldAskGuestCount({ ...base, guestSetted: true })).toBe(false);
    expect(shouldAskGuestCount({ ...base, presetUseGuest: false })).toBe(false);
    expect(shouldAskGuestCount({ ...base, usePresets: false })).toBe(false);
    expect(shouldAskGuestCount({ ...base, isRefund: true })).toBe(false);
    expect(shouldAskGuestCount({ ...base, finalized: true })).toBe(false);
    expect(shouldAskGuestCount({ ...base, isRestaurant: false })).toBe(false);
  });

  test('split guests are removed from the original order', () => {
    expect(redistributeGuestCount(2, 5, false)).toBe(3);
    expect(redistributeGuestCount(0, 5, false)).toBeNull();
    expect(redistributeGuestCount(2, 5, true)).toBeNull();
  });
});
