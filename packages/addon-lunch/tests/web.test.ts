import { describe, expect, test } from 'bun:test';

import {
  buildLunchSearchDomain,
  buildOrderLineAction,
  computeCurrencyAmount,
  computeDashboardCanOrder,
  computeDashboardHasLines,
  computeDashboardLocationName,
  computeFavoriteFieldReadonly,
  computeLineBadgeClass,
  computeLineCanAdd,
  computeLineCanEdit,
  computeLineHasToppings,
  computeSearchDateFilterKey,
  filterKanbanGroupsOrRecords,
  filterListRecords,
  mergeLunchSearchState,
} from '../web';

// Odoo 20 source: addons/lunch/static/src (pinned 67611077d3ee).

describe('order line getters (lunch_dashboard.js)', () => {
  test('canEdit locks sent and confirmed lines', () => {
    expect(computeLineCanEdit('new')).toBe(true);
    expect(computeLineCanEdit('ordered')).toBe(true);
    expect(computeLineCanEdit('sent')).toBe(false);
    expect(computeLineCanEdit('confirmed')).toBe(false);
  });

  test('canAdd needs the wallet to cover the line and the unpaid subtotal', () => {
    const line = { productUnitPrice: 5, toppingUnitPrices: [1], rawState: 'new' };
    expect(computeLineCanAdd({ line, unpaidSubtotal: 2, walletWithConfig: 10 })).toBe(true);
    expect(computeLineCanAdd({ line, unpaidSubtotal: 2, walletWithConfig: 7 })).toBe(false);
    expect(
      computeLineCanAdd({
        line: { ...line, rawState: 'sent' },
        unpaidSubtotal: 0,
        walletWithConfig: 100,
      }),
    ).toBe(false);
  });

  test('badge classes map the raw states', () => {
    expect(computeLineBadgeClass('new')).toBe('secondary');
    expect(computeLineBadgeClass('confirmed')).toBe('success');
    expect(computeLineBadgeClass('sent')).toBe('info');
    expect(computeLineBadgeClass('ordered')).toBe('primary');
    expect(computeLineBadgeClass('cancelled')).toBeUndefined();
  });

  test('hasToppings and the dashboard getters', () => {
    expect(computeLineHasToppings([])).toBe(false);
    expect(computeLineHasToppings([1])).toBe(true);
    expect(computeDashboardHasLines(null)).toBe(false);
    expect(computeDashboardHasLines([])).toBe(false);
    expect(computeDashboardHasLines([1])).toBe(true);
    expect(computeDashboardCanOrder('new')).toBe(true);
    expect(computeDashboardCanOrder('ordered')).toBe(false);
    expect(computeDashboardCanOrder(null)).toBe(false);
    expect(computeDashboardLocationName([1, 'Farm 1'])).toBe('Farm 1');
    expect(computeDashboardLocationName([false, false])).toBeNull();
    expect(computeDashboardLocationName(null)).toBeNull();
  });

  test('currency amount parses then fixes two digits', () => {
    expect(computeCurrencyAmount('12.5')).toBe('12.50');
    expect(computeCurrencyAmount(12.05)).toBe('12.05');
  });
});

describe('search model (search_model.js)', () => {
  test('the weekday filter key follows JS getDay', () => {
    expect(computeSearchDateFilterKey(0)).toBe('available_on_sun');
    expect(computeSearchDateFilterKey(1)).toBe('available_on_mon');
    expect(computeSearchDateFilterKey(6)).toBe('available_on_sat');
  });

  test('state round-trips location and user when set', () => {
    expect(mergeLunchSearchState({ state: { locationId: 1, userId: 2 }, locationId: 3 })).toEqual({
      locationId: 3,
      userId: 2,
    });
    expect(
      mergeLunchSearchState({ state: { locationId: 1, userId: 2 }, locationId: null }),
    ).toEqual({
      locationId: 1,
      userId: 2,
    });
  });

  test('the domain gains the location filter only when a location is set', () => {
    const domain = [['name', '=', 'Pizza']] as const;
    expect(buildLunchSearchDomain(domain, null)).toEqual(domain);
    expect(buildLunchSearchDomain(domain, 2)).toEqual([
      '&',
      ['name', '=', 'Pizza'],
      ['is_available_at', '=', 2],
    ]);
  });
});

describe('renderer mixin (lunch_renderer_mixin.js)', () => {
  test('builds the order action with the search context and optional res_id', () => {
    expect(
      buildOrderLineAction({
        userId: 1,
        date: '2021-01-29',
        locationId: 2,
        productId: 3,
        orderId: 4,
      }),
    ).toEqual({
      res_model: 'lunch.order',
      name: 'Configure Your Order',
      type: 'ir.actions.act_window',
      views: [[false, 'form']],
      target: 'new',
      context: {
        default_user_id: 1,
        default_date: '2021-01-29',
        default_lunch_location_id: 2,
        default_product_id: 3,
      },
      res_id: 4,
    });
    expect(
      buildOrderLineAction({ userId: null, date: null, locationId: null, productId: 3 }),
    ).toEqual({
      res_model: 'lunch.order',
      name: 'Configure Your Order',
      type: 'ir.actions.act_window',
      views: [[false, 'form']],
      target: 'new',
      context: { default_product_id: 3 },
    });
  });
});

describe('view guards', () => {
  test('no location hides the kanban and list records', () => {
    expect(filterKanbanGroupsOrRecords({ locationId: null, groupsOrRecords: [1, 2] })).toEqual([]);
    expect(filterKanbanGroupsOrRecords({ locationId: 1, groupsOrRecords: [1, 2] })).toEqual([1, 2]);
    expect(filterListRecords({ locationId: null, records: [1, 2] })).toEqual([]);
    expect(filterListRecords({ locationId: 1, records: [1, 2] })).toEqual([1, 2]);
  });

  test('the favorite widget is readonly only when the attribute says so', () => {
    expect(computeFavoriteFieldReadonly(undefined)).toBe(false);
    expect(computeFavoriteFieldReadonly(false)).toBe(false);
    expect(computeFavoriteFieldReadonly(true)).toBe(true);
    expect(computeFavoriteFieldReadonly('1')).toBe(true);
  });
});
